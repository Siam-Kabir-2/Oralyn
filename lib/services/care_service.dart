import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import 'api_settings_service.dart';
import 'clerk_session_provider.dart';

enum CarePdfKind {
  labReport('lab-report'),
  prescription('prescription');

  const CarePdfKind(this.path);
  final String path;
}

class CareException implements Exception {
  const CareException(this.message);
  final String message;
}

class CareService {
  CareService({
    http.Client? client,
    Future<String?> Function()? tokenProvider,
    Uri? predictionEndpoint,
  })  : _client = client ?? http.Client(),
        _ownsClient = client == null,
        _tokenProvider = tokenProvider ?? ClerkSessionProvider.token,
        _predictionEndpoint = predictionEndpoint;

  final http.Client _client;
  final bool _ownsClient;
  final Future<String?> Function() _tokenProvider;
  final Uri? _predictionEndpoint;

  Future<Map<String, dynamic>> documents(String screeningId) =>
      _json('/screenings/${Uri.encodeComponent(screeningId)}/documents');

  Future<Map<String, dynamic>> labCatalog() => _json('/lab/catalog');

  Future<Map<String, dynamic>> sandboxEarnings() =>
      _json('/payments/sandbox/doctor/earnings');

  Future<void> requestSandboxWithdrawal(String requestId, int amountMinor) async {
    await _request('/payments/sandbox/doctor/withdrawals', body: {
      'request_id': requestId,
      'amount_minor': amountMinor,
    });
  }

  Future<int> consultationQuote(String screeningId, String doctorId) async {
    final result = await _json('/payments/sandbox/quote', body: {
      'kind': 'consultation',
      'target_id': screeningId,
      'doctor_directory_id': doctorId,
    });
    final price = result['amount_minor'];
    if (price is int && price >= 1000) return price;
    throw const CareException('The consultation price is unavailable.');
  }

  Future<Map<String, dynamic>> startSandboxCheckout({
    required String targetId,
    String? doctorDirectoryId,
    required int amountMinor,
  }) =>
      _json('/payments/sandbox/checkout', body: {
        'kind': doctorDirectoryId == null ? 'lab' : 'consultation',
        'target_id': targetId,
        if (doctorDirectoryId != null) ...{
          'doctor_directory_id': doctorDirectoryId,
          'consent_to_share': true,
        },
        'expected_amount_minor': amountMinor,
      });

  Future<void> orderLab(
    String assignmentId, {
    required String requestId,
    required String facilityId,
    required List<String> testCodes,
    required String clinicalNotes,
  }) async {
    await _request(
        '/doctor/cases/${Uri.encodeComponent(assignmentId)}/lab-orders',
        body: {
          'request_id': requestId,
          'facility_id': facilityId,
          'test_codes': testCodes,
          'clinical_notes': clinicalNotes,
        });
  }

  Future<void> issuePrescription(
    String assignmentId, {
    required String requestId,
    required String diagnosis,
    required List<Map<String, String>> medications,
    required String advice,
    required String followUp,
  }) async {
    await _request(
        '/doctor/cases/${Uri.encodeComponent(assignmentId)}/prescriptions',
        body: {
          'request_id': requestId,
          'diagnosis': diagnosis,
          'medications': medications,
          'advice': advice,
          'follow_up': followUp,
        });
  }

  Future<Uint8List> download(CarePdfKind kind, String id) async {
    final response = await _request(
        '/documents/${kind.path}/${Uri.encodeComponent(id)}/pdf');
    if (response.headers['content-type']?.startsWith('application/pdf') !=
        true) {
      throw const CareException('The care document is unavailable.');
    }
    return response.bodyBytes;
  }

  Future<Map<String, dynamic>> _json(String path,
      {Map<String, dynamic>? body}) async {
    final response = await _request(path, body: body);
    try {
      final decoded = jsonDecode(utf8.decode(response.bodyBytes));
      if (decoded is Map<String, dynamic>) return decoded;
    } on FormatException {
      // An unparseable response uses the same user-facing error.
    }
    throw const CareException('The care service returned an invalid response.');
  }

  Future<http.Response> _request(String path,
      {Map<String, dynamic>? body}) async {
    try {
      final token = await _tokenProvider();
      if (token == null || token.isEmpty) {
        throw const CareException('Your session has ended. Sign in again.');
      }
      final endpoint =
          _predictionEndpoint ?? await ApiSettingsService().getPredictionUri();
      final target =
          endpoint.replace(path: '', query: null, fragment: null).resolve(path);
      final request = http.Request(body == null ? 'GET' : 'POST', target)
        ..followRedirects = false
        ..headers['authorization'] = 'Bearer $token';
      if (body != null) {
        request.headers['content-type'] = 'application/json';
        request.body = jsonEncode(body);
      }
      final response = await _client
          .send(request)
          .then(http.Response.fromStream)
          .timeout(const Duration(seconds: 30));
      if (response.statusCode >= 200 && response.statusCode < 300)
        return response;
      throw CareException(switch (response.statusCode) {
        401 => 'Your session has ended. Sign in again.',
        403 || 404 => 'This care record is unavailable to your account.',
        409 =>
          'This request conflicts with an earlier update. Refresh the case before retrying.',
        422 => 'Check the care details and try again.',
        _ => 'The care service is temporarily unavailable.',
      });
    } on TimeoutException {
      throw const CareException('The care request timed out. Try again.');
    } on http.ClientException {
      throw const CareException('Unable to reach the care service.');
    }
  }

  void close() {
    if (_ownsClient) _client.close();
  }
}
