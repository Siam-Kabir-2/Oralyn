import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/core/utils/request_id.dart';
import 'package:oralyn/services/care_service.dart';

void main() {
  test('orders send shared case identity and a retry-safe request UUID',
      () async {
    final requestId = newClientRequestId();
    expect(
        requestId,
        matches(RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        )));
    final client = MockClient((request) async {
      expect(request.url.path, '/doctor/cases/assignment/lab-orders');
      expect(request.method, 'POST');
      expect(request.headers['authorization'], 'Bearer test-session');
      expect(jsonDecode(request.body), {
        'request_id': requestId,
        'facility_id': 'facility',
        'test_codes': ['CYTO_EXFOL'],
        'clinical_notes': 'Synthetic',
      });
      return http.Response('{}', 201);
    });
    addTearDown(client.close);
    final service = CareService(
        client: client,
        tokenProvider: () async => 'test-session',
        predictionEndpoint: Uri.parse('https://api.example.test/predict'));
    await service.orderLab('assignment',
        requestId: requestId,
        facilityId: 'facility',
        testCodes: ['CYTO_EXFOL'],
        clinicalNotes: 'Synthetic');
  });

  test('PDF download uses the shared JSON API origin and authenticated bytes',
      () async {
    final client = MockClient((request) async {
      expect(request.url.toString(),
          'https://api.example.test/documents/lab-report/document/pdf');
      expect(request.headers['authorization'], 'Bearer test-session');
      expect(request.followRedirects, isFalse);
      return http.Response('%PDF-synthetic', 200,
          headers: {'content-type': 'application/pdf'});
    });
    addTearDown(client.close);
    final service = CareService(
        client: client,
        tokenProvider: () async => 'test-session',
        predictionEndpoint: Uri.parse('https://api.example.test/predict'));
    expect(
        utf8.decode(await service.download(CarePdfKind.labReport, 'document')),
        '%PDF-synthetic');
  });

  test('checkout reads the authenticated receipt and filters hosted links',
      () async {
    const paymentId = 'aaaaaaaa-0000-4000-8000-000000000001';
    var responseLink = 'https://sandbox.sslcommerz.com/checkout';
    var responseId = paymentId;
    final client = MockClient((request) async {
      expect(request.method, 'GET');
      expect(request.url.path, '/payments/sandbox/checkout/$paymentId');
      expect(request.headers['authorization'], 'Bearer test-session');
      expect(request.followRedirects, isFalse);
      return http.Response(
          jsonEncode({
            'id': responseId,
            'amount_minor': 52751,
            'currency': 'BDT',
            'state': 'open',
            'checkout_url': responseLink,
          }),
          200);
    });
    addTearDown(client.close);
    final service = CareService(
      client: client,
      tokenProvider: () async => 'test-session',
      predictionEndpoint: Uri.parse('https://api.example.test/predict'),
    );
    final open = await service.sandboxCheckoutStatus(paymentId);
    expect(open.state, SandboxCheckoutState.open);
    expect(open.checkoutUri, Uri.parse(responseLink));

    responseLink = 'https://sandbox.sslcommerz.com.example.test/checkout';
    expect(
        (await service.sandboxCheckoutStatus(paymentId)).checkoutUri, isNull);
    responseId = 'aaaaaaaa-0000-4000-8000-000000000002';
    await expectLater(service.sandboxCheckoutStatus(paymentId),
        throwsA(isA<CareException>()));
  });
}
