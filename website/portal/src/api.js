export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const errors = {
  400: 'Check the submitted information or choose a supported image.',
  401: 'Your session has ended. Sign in again.',
  402: 'Payment is required before this request can proceed.',
  403: 'Your account cannot access this resource.',
  404: 'This record is no longer available to your account.',
  409: 'This request conflicts with a newer update. Refresh and try again.',
  413: 'Choose an image smaller than 10 MB.',
  422: 'Check the required fields and try again.',
};

export function parseApiOrigin(value) {
  if (value === '/api') return value;
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash
  ) {
    throw new Error('Set NEXT_PUBLIC_ORALYN_API_ORIGIN to /api, an HTTPS origin, or a local API origin.');
  }
  return url.origin;
}

const serviceErrors = {
  admin_totp_required: 'Verify your authenticator to continue.',
  admin_totp_recent_sign_in: 'Sign out and sign in again, then return here to set up your authenticator.',
  admin_totp_state_changed: 'Your authenticator settings changed. Refresh this page.',
  admin_totp_setup_expired: 'This setup code expired. Start setup again.',
  admin_totp_locked: 'Too many attempts. Try again in five minutes.',
  admin_totp_wrong_code: 'That code did not work. Wait for a new code and try again.',
  sandbox_finance_setup_required: 'Sandbox Finance has not been set up in the database yet.',
};

export function createApi(origin, getToken, fetchRequest = fetch, { adminProof, onAdminLock } = {}) {
  async function request(path, { method = 'GET', body, signal, binary = false } = {}) {
    const token = await getToken();
    if (!token) throw new ApiError(401, errors[401]);

    const headers = { Authorization: `Bearer ${token}` };
    const adminRequest = path.startsWith('/admin/') || path.startsWith('/payments/sandbox/admin/');
    if (adminRequest && adminProof) headers['X-Oralyn-Admin-Proof'] = adminProof;
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetchRequest(`${origin}${path}`, {
        method, body, headers, signal, credentials: 'omit', cache: 'no-store',
        redirect: 'error',
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error('Unable to reach the Oralyn service. Check your connection.');
    }
    if (!response.ok) {
      const detail = adminRequest || path.startsWith('/payments/sandbox/')
        ? (await response.json().catch(() => null))?.detail : null;
      const code = typeof detail === 'string' && Object.hasOwn(serviceErrors, detail) ? detail : null;
      if (code === 'admin_totp_required' && adminProof) onAdminLock?.();
      throw new ApiError(response.status,
        serviceErrors[code] || errors[response.status] || 'The Oralyn service is temporarily unavailable.', code);
    }
    if (response.status === 204) return;
    return binary ? response.blob() : response.json();
  }

  const screeningPath = (id) => `/screenings/${encodeURIComponent(id)}`;
  const doctorCasePath = (id) => `/doctor/cases/${encodeURIComponent(id)}`;
  const messagesPath = (id) => `/cases/${encodeURIComponent(id)}/messages`;
  const list = async (path, signal) => (await request(path, { signal })).items;
  const adminPage = (section, params, signal) => request(
    `/admin/${section}?${new URLSearchParams(params)}`, { signal },
  );
  const adminUpdate = (section, id, action, body) => request(
    `/admin/${section}/${encodeURIComponent(id)}/${action}`, { method: 'PUT', body },
  );

  return {
    me: (signal) => request('/me', { signal }),
    applyAsDoctor: (body) => request('/doctor/applications', { method: 'POST', body }),
    adminAuthenticator: (signal) => request('/admin/authenticator', { signal }),
    beginAdminAuthenticator: () => request('/admin/authenticator/setup', { method: 'POST' }),
    verifyAdminAuthenticator: (body) => request('/admin/authenticator/verify', { method: 'POST', body }),
    screenings: (signal) => list('/screenings', signal),
    doctors: (signal) => list('/doctors', signal),
    reviewRequests: (signal) => list('/review-requests', signal),
    feedback: (signal) => list('/feedback', signal),
    conversations: (signal) => list('/conversations', signal),
    caseMessages(id, { before, limit, signal }) {
      const params = new URLSearchParams({ limit });
      if (before) {
        params.set('before_at', before.created_at);
        params.set('before_id', before.id);
      }
      return list(`${messagesPath(id)}?${params}`, signal);
    },
    sendCaseMessage: (id, body, signal) => request(messagesPath(id), { method: 'POST', body, signal }),
    assignedCases: (signal) => list('/doctor/cases', signal),
    assignedCase: (id, signal) => request(doctorCasePath(id), { signal }),
    screeningAsset(id, kind, signal) {
      if (kind !== 'original' && kind !== 'gradcam') throw new Error('Unknown image type.');
      return request(`${screeningPath(id)}/assets/${kind}`, { signal, binary: true });
    },
    async saveScreening(file, idempotencyKey) {
      if (file.size > 4_000_000 && file.size <= 10 * 1024 * 1024) {
        let grant;
        try {
          grant = await request('/screenings/uploads', {
            method: 'POST', body: { byte_size: file.size, idempotency_key: idempotencyKey },
          });
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) throw error;
        }
        if (grant) {
          if (grant.saved) return grant.saved;
          const url = new URL(grant.upload_url);
          if (url.protocol !== 'https:' || url.username || url.password || url.hash
              || !url.pathname.startsWith('/storage/v1/object/upload/sign/screening-upload-staging/')
              || !url.searchParams.get('token') || typeof grant.ticket !== 'string') {
            throw new Error('Unable to authorize the private image upload.');
          }
          let uploaded;
          try {
            uploaded = await fetchRequest(url.href, {
              method: 'PUT', body: file, headers: { 'Content-Type': 'application/octet-stream' },
              credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
            });
          } catch {
            throw new Error('Unable to upload the image. Check your connection and try again.');
          }
          if (!uploaded.ok) throw new ApiError(uploaded.status, 'Private image upload failed. Try again.');
          return request('/screenings/uploads/complete', {
            method: 'POST', body: { ticket: grant.ticket },
          });
        }
      }
      const body = new FormData();
      body.set('image', file);
      body.set('idempotency_key', idempotencyKey);
      return request('/screenings', { method: 'POST', body });
    },
    requestReview(id, directoryId) {
      return request(`${screeningPath(id)}/review-request`, {
        method: 'POST',
        body: { consent_to_share: true, preferred_doctor_directory_id: directoryId },
      });
    },
    saveReview(id, review) {
      return request(`${doctorCasePath(id)}/review`, { method: 'PUT', body: review });
    },
    adminDoctors: (params, signal) => adminPage('doctors', params, signal),
    adminPatients: (params, signal) => adminPage('patients', params, signal),
    adminActivity: (params, signal) => adminPage('activity', params, signal),
    adminLabs: (params, signal) => adminPage('labs', params, signal),
    adminLabStaff: (facility, params, signal) => adminPage(`labs/${encodeURIComponent(facility)}/staff`, params, signal),
    createAdminLab: (body) => request('/admin/labs', { method: 'POST', body }),
    findAdminLabStaff: (email) => request('/admin/labs/staff-lookup', { method: 'POST', body: { email } }),
    assignAdminLabStaff: (facility, body) => request(`/admin/labs/${encodeURIComponent(facility)}/staff`, {
      method: 'POST', body,
    }),
    removeAdminLabStaff: (facility, membership, body) => request(
      `/admin/labs/${encodeURIComponent(facility)}/staff/${encodeURIComponent(membership)}/removal`,
      { method: 'PUT', body },
    ),
    adminVerification: (id, body) => adminUpdate('doctors', id, 'verification', body),
    adminFee: (id, body) => adminUpdate('doctors', id, 'fee', body),
    adminRestriction: (id, body) => adminUpdate('patients', id, 'restriction', body),
    caseDocuments: (id, signal) => request(`${screeningPath(id)}/documents`, { signal }),
    labCatalog: (signal) => request('/lab/catalog', { signal }),
    createLabOrder: (id, body) => request(`${doctorCasePath(id)}/lab-orders`, { method: 'POST', body }),
    issuePrescription: (id, body) => request(`${doctorCasePath(id)}/prescriptions`, { method: 'POST', body }),
    labQueue: (params, signal) => request(`/lab/orders?${new URLSearchParams(params)}`, { signal }),
    startLabOrder: (id) => request(`/lab/orders/${encodeURIComponent(id)}/start`, { method: 'PUT' }),
    submitLabReport: (id, body) => request(`/lab/orders/${encodeURIComponent(id)}/report`, { method: 'PUT', body }),
    carePdf(id, kind) {
      if (kind !== 'prescription' && kind !== 'lab-report') throw new Error('Unknown document type.');
      return request(`/documents/${kind}/${encodeURIComponent(id)}/pdf`, { binary: true });
    },
    checkoutQuote: (body) => request('/payments/sandbox/quote', { method: 'POST', body }),
    startCheckout: (body) => request('/payments/sandbox/checkout', { method: 'POST', body }),
    checkoutStatus: (id, signal) => request(`/payments/sandbox/checkout/${encodeURIComponent(id)}`, { signal }),
    sandboxEarnings: (signal) => request('/payments/sandbox/doctor/earnings', { signal }),
    requestSandboxWithdrawal: (body) => request('/payments/sandbox/doctor/withdrawals', { method: 'POST', body }),
    sandboxFinance: (offset, signal) => request(`/payments/sandbox/admin/finance?offset=${offset}`, { signal }),
    sandboxFinancePage: (section, filter, offset, signal) => request(
      `/payments/sandbox/admin/finance/${encodeURIComponent(section)}?${new URLSearchParams({ filter, offset })}`, { signal },
    ),
    resolveSandboxWithdrawal: (id, body) => request(
      `/payments/sandbox/admin/withdrawals/${encodeURIComponent(id)}`, { method: 'PUT', body },
    ),
  };
}
