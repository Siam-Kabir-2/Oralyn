import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/services/doctor_case_service.dart';
import 'package:oralyn/services/case_message_service.dart';
import 'package:oralyn/views/screens/doctors/doctor_workspace.dart';

void main() {
  testWidgets('Patient workspace opens only after the server confirms the role',
      (tester) async {
    final roleResponse = Completer<http.Response>();
    final service = DoctorCaseService(
      client: MockClient((request) async {
        if (request.url.path == '/me') return roleResponse.future;
        return http.Response('{}', 503);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: RoleHomeScreen(caseService: service, preferredRole: 'patient'),
    ));
    await tester.pump();
    expect(find.text('Checking account access'), findsOneWidget);
    expect(find.text('Home'), findsNothing);

    roleResponse.complete(http.Response('{"application_role":"patient"}', 200));
    await tester.pumpAndSettle();
    expect(find.text('Checking account access'), findsNothing);
    expect(find.text('Home'), findsOneWidget);
    service.close();
  });

  testWidgets('Patient entering Doctor sign in sees application, not cases',
      (tester) async {
    var caseRequests = 0;
    final service = DoctorCaseService(
      client: MockClient((request) async {
        if (request.url.path == '/doctor/cases') caseRequests++;
        return http.Response('{"application_role":"patient"}', 200);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: RoleHomeScreen(caseService: service, preferredRole: 'doctor'),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Apply as Doctor'), findsOneWidget);
    expect(find.text('Continue as Patient'), findsOneWidget);
    expect(caseRequests, 0);
    service.close();
  });

  testWidgets('pending Doctor refresh enters workspace after verification',
      (tester) async {
    var verified = false;
    var caseRequests = 0;
    final service = DoctorCaseService(
      client: MockClient((request) async {
        if (request.url.path == '/me') {
          return http.Response(
              '{"application_role":"doctor",'
              '"doctor_profiles":{"display_name":"Synthetic Doctor",'
              '"verification_state":"${verified ? 'verified' : 'pending'}"}}',
              200);
        }
        if (request.url.path == '/doctor/cases') {
          caseRequests++;
          return http.Response('{"items":[]}', 200);
        }
        return http.Response('{}', 404);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester
        .pumpWidget(MaterialApp(home: RoleHomeScreen(caseService: service)));
    await tester.pumpAndSettle();
    expect(find.text('Application pending'), findsOneWidget);
    expect(caseRequests, 0);
    verified = true;
    await tester.tap(find.text('Refresh status'));
    await tester.pumpAndSettle();
    expect(find.text('Doctor workspace'), findsOneWidget);
    expect(caseRequests, 1);
    service.close();
  });

  testWidgets('Doctor role error shows setup without Patient shell',
      (tester) async {
    final service = DoctorCaseService(
      client: MockClient((_) async => http.Response('{}', 503)),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: RoleHomeScreen(caseService: service, preferredRole: 'doctor'),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Doctor workspace'), findsOneWidget);
    expect(find.text('Connect to continue'), findsOneWidget);
    expect(find.text('Screening server settings'), findsOneWidget);
    expect(find.text('Home'), findsNothing);
    service.close();
  });

  testWidgets('role lookup failure offers retry before any personal workspace',
      (tester) async {
    var attempts = 0;
    final service = DoctorCaseService(
      client: MockClient((_) async {
        attempts++;
        return attempts == 1
            ? http.Response('{}', 503)
            : http.Response('{"application_role":"patient"}', 200);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester
        .pumpWidget(MaterialApp(home: RoleHomeScreen(caseService: service)));
    await tester.pumpAndSettle();
    expect(find.text('Your workspace'), findsOneWidget);
    expect(find.text('Retry connection'), findsOneWidget);
    expect(find.text('Home'), findsNothing);
    await tester.tap(find.text('Retry connection'));
    await tester.pumpAndSettle();
    expect(find.text('Home'), findsOneWidget);
    expect(attempts, 2);
    service.close();
  });

  testWidgets(
      'confirmed Admin opens the configured web portal without app data',
      (tester) async {
    const portal = 'https://admin.example.test/admin';
    const channel = MethodChannel('plugins.flutter.io/url_launcher');
    final messenger = tester.binding.defaultBinaryMessenger;
    final launches = <MethodCall>[];
    messenger.setMockMethodCallHandler(channel, (call) async {
      launches.add(call);
      return true;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));

    final service = DoctorCaseService(
      client: MockClient((request) async {
        expect(request.url.path, '/me');
        return http.Response('{"application_role":"admin"}', 200);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    addTearDown(service.close);
    await tester.pumpWidget(MaterialApp(
      home: RoleHomeScreen(
        caseService: service,
        preferredRole: 'patient',
        adminPortalUrl: portal,
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Home'), findsNothing);
    expect(find.text('Doctor workspace'), findsNothing);
    expect(find.text('Sign out'), findsOneWidget);
    expect(launches, isEmpty);

    await tester.tap(find.text('Open Admin Portal'));
    await tester.pumpAndSettle();
    expect(launches.single.method, 'launch');
    expect(launches.single.arguments['url'], portal);
    expect(launches.single.arguments['useWebView'], isFalse);
  });

  testWidgets('Doctor application entry checks for Admin before the form',
      (tester) async {
    final service = DoctorCaseService(
      client: MockClient((request) async {
        expect(request.url.path, '/me');
        return http.Response('{"application_role":"admin"}', 200);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    addTearDown(service.close);
    await tester.pumpWidget(MaterialApp(
      home: RoleHomeScreen(
        caseService: service,
        preferredRole: 'doctor',
        openDoctorApplication: true,
        adminPortalUrl: 'http://localhost:5173/admin',
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Continue on the web'), findsOneWidget);
    expect(find.text('Sign out'), findsOneWidget);
    expect(find.text('Open Admin Portal'), findsNothing);
    expect(find.text('Submit application'), findsNothing);
  });

  testWidgets('unverified Doctor sees account state without fetching cases',
      (tester) async {
    var requests = 0;
    final service = DoctorCaseService(
      client: MockClient((_) async {
        requests++;
        return http.Response('{}', 200);
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: DoctorWorkspace(
        caseService: service,
        profile: const {
          'application_role': 'doctor',
          'doctor_profiles': {
            'display_name': 'Synthetic Doctor',
            'verification_state': 'pending',
            'specialization': 'Oral medicine',
            'qualification': 'Synthetic qualification',
            'registration_reference': 'TEST-001',
          },
        },
      ),
    ));
    expect(find.textContaining('Verification pending'), findsOneWidget);
    expect(find.byTooltip('Screening server'), findsOneWidget);
    expect(find.text('No assigned cases yet.'), findsNothing);
    expect(requests, 0);
    service.close();
  });

  testWidgets('verified Doctor sees real assignment and status filter',
      (tester) async {
    final service = DoctorCaseService(
      client: MockClient((request) async {
        expect(request.url.path, '/doctor/cases');
        return http.Response(
          '{"items":[{"id":"assignment-1","assigned_at":"2026-11-12",'
          '"review_requests":{"screening_id":"screening-1","status":"assigned"}}]}',
          200,
          headers: {'content-type': 'application/json'},
        );
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    final messageService = CaseMessageService(
      client: MockClient((request) async {
        expect(request.url.path, '/conversations');
        return http.Response('{"items":[]}', 200,
            headers: {'content-type': 'application/json'});
      }),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: DoctorWorkspace(
        caseService: service,
        messageService: messageService,
        profile: const {
          'application_role': 'doctor',
          'doctor_profiles': {
            'display_name': 'Synthetic Doctor',
            'verification_state': 'verified',
          },
        },
      ),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(NavigationDestination, 'Cases'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Case OR-SCREENIN'), findsOneWidget);
    expect(find.text('Assigned cases'), findsWidgets);
    await tester.tap(find.widgetWithText(ChoiceChip, 'in review'));
    await tester.pumpAndSettle();
    expect(find.text('No cases match this view.'), findsOneWidget);
    await tester.tap(find.text('Messages').last);
    await tester.pumpAndSettle();
    expect(find.text('Patient conversations'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Doctor workspace'), findsOneWidget);
    service.close();
    messageService.close();
  });
}
