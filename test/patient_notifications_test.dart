import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/core/routes/app_routes.dart';
import 'package:oralyn/data/mock/mock_data.dart';
import 'package:oralyn/services/case_message_service.dart';
import 'package:oralyn/services/patient_notification_service.dart';
import 'package:oralyn/services/patient_notification_state.dart';
import 'package:oralyn/services/review_request_service.dart';
import 'package:oralyn/views/screens/home/main_shell.dart';
import 'package:oralyn/views/screens/messages/patient_notifications_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  final endpoint = Uri.parse('https://example.test/predict');
  final result = MockData.results.first;
  const messageAt = '2026-12-02T10:00:00Z';
  const reviewAt = '2026-12-02T11:00:00Z';

  http.Response rows(List<Map<String, Object?>> items) =>
      http.Response(jsonEncode({'items': items}), 200);

  PatientNotificationService serviceFor(MockClient client) =>
      PatientNotificationService(
        messages: CaseMessageService(
          client: client,
          predictionEndpoint: endpoint,
          tokenProvider: () async => 'synthetic',
        ),
        reviews: ReviewRequestService(
          client: client,
          predictionEndpoint: endpoint,
          tokenProvider: () async => 'synthetic',
        ),
      );

  final feedback = rows([
    {
      'review_id': 'review',
      'screening_id': result.id,
      'doctor_name': 'Review Doctor',
      'submitted_at': reviewAt,
    },
  ]);

  test('combines reviews and incoming case updates without alerting for self',
      () async {
    var threadRequests = 0;
    final client = MockClient((request) async {
      expect(request.headers['authorization'], 'Bearer synthetic');
      final path = request.url.path;
      if (path == '/feedback') return feedback;
      if (path == '/conversations') {
        return rows([
          for (final id in ['incoming', 'self'])
            {
              'assignment_id': id,
              'screening_id': result.id,
              'doctor_name': 'Message Doctor',
              'is_active': true,
              'assigned_at': '2026-12-01T00:00:00Z',
              'last_message_at': messageAt,
            },
        ]);
      }
      threadRequests++;
      return rows([
        {
          'id': 'self',
          'body': 'Sent by this Patient',
          'sender_is_self': true,
          'created_at': messageAt,
        },
        if (path == '/cases/incoming/messages')
          {
            'id': 'incoming',
            'body': 'Private text',
            'sender_is_self': false,
            'created_at': '2026-12-02T09:00:00Z',
          },
      ]);
    });
    addTearDown(client.close);
    final service = serviceFor(client);
    addTearDown(service.close);

    final feed = await service.load();
    expect(feed.incomplete, isFalse);
    expect(feed.items.map((item) => item.doctorName),
        ['Review Doctor', 'Message Doctor']);
    expect(feed.items.last.id, 'message:incoming');
    expect(feed.items.last.conversation?.assignmentId, 'incoming');
    expect((await service.load()).items.length, 2);
    expect(threadRequests, 2);
  });

  test('preserves available review notifications during a messaging failure',
      () async {
    final client = MockClient((request) async =>
        request.url.path == '/feedback' ? feedback : http.Response('{}', 503));
    addTearDown(client.close);
    final service = serviceFor(client);
    addTearDown(service.close);

    final feed = await service.load();
    expect(feed.incomplete, isTrue);
    expect(feed.items.single.doctorName, 'Review Doctor');
  });

  testWidgets('badge, review link and read state are scoped to the account',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    final client = MockClient((request) async =>
        request.url.path == '/feedback' ? feedback : rows([]));
    addTearDown(client.close);
    Widget app(String accountId) => MaterialApp(
          key: ValueKey(accountId),
          home: Scaffold(
            body: PatientNotificationsButton(
              key: ValueKey(accountId),
              accountId: accountId,
              findScreening: (id) async => id == result.id ? result : null,
              service: serviceFor(client),
            ),
          ),
          onGenerateRoute: (settings) {
            expect(settings.name, AppRoutes.historyDetail);
            expect(settings.arguments, same(result));
            return MaterialPageRoute<void>(
              builder: (_) => const Scaffold(body: Text('Screening detail')),
            );
          },
        );

    await tester.pumpWidget(app('patient-a'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Notifications (1 unread)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Doctor review ready'));
    await tester.pumpAndSettle();
    expect(find.text('Screening detail'), findsOneWidget);

    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(app('patient-a'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Notifications'), findsOneWidget);

    await tester.pumpWidget(app('patient-b'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Notifications (1 unread)'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('Chat dot tracks incoming messages until the thread is read',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    var lastMessageAt = messageAt;
    var unavailable = false;
    var messages = <Map<String, Object?>>[
      {
        'id': 'own-message',
        'body': 'Patient reply',
        'sender_is_self': true,
        'created_at': messageAt,
      },
    ];
    final client = MockClient((request) async {
      switch (request.url.path) {
        case '/feedback':
          return feedback;
        case '/conversations':
          if (unavailable) return http.Response('{}', 503);
          return rows([
            {
              'assignment_id': 'fixture-case',
              'screening_id': result.id,
              'doctor_name': 'Message Doctor',
              'is_active': true,
              'assigned_at': '2026-12-01T00:00:00Z',
              'last_message_at': lastMessageAt,
            },
          ]);
        case '/cases/fixture-case/messages':
          return rows(messages);
      }
      return http.Response('{}', 404);
    });
    addTearDown(client.close);

    Widget app(String account) => MaterialApp(
          home: PatientNotificationScope(
            key: ValueKey(account),
            accountId: account,
            service: serviceFor(client),
            child: const MainShell(),
          ),
        );
    final dot = find.byKey(const ValueKey('chat-unread-dot'));
    final chat = find.text('Chat');
    await tester.pumpWidget(app('patient-a'));
    await tester.pumpAndSettle();
    expect(dot, findsNothing); // Neither a review nor a self-sent message.

    lastMessageAt = '2026-12-02T10:01:00Z';
    messages = [
      {
        'id': 'doctor-message',
        'body': 'Synthetic incoming message',
        'sender_is_self': false,
        'created_at': lastMessageAt,
      },
      ...messages,
    ];
    await tester.pump(const Duration(seconds: 45));
    await tester.pumpAndSettle();
    expect(dot, findsOneWidget);

    unavailable = true;
    await tester.pump(const Duration(seconds: 45));
    await tester.pumpAndSettle();
    expect(dot, findsOneWidget);
    unavailable = false;

    await tester.tap(chat);
    await tester.pumpAndSettle();
    expect(
        dot, findsOneWidget); // Viewing the conversation list is insufficient.
    await tester.tap(find.text('Message Doctor'));
    await tester.pumpAndSettle();
    expect(find.text('Synthetic incoming message'), findsOneWidget);
    expect(dot, findsNothing);

    await tester.tap(find.text('Home'));
    await tester.pumpAndSettle();
    lastMessageAt = '2026-12-02T10:02:00Z';
    messages = [
      {
        'id': 'later-doctor-message',
        'body': 'Another synthetic incoming message',
        'sender_is_self': false,
        'created_at': lastMessageAt,
      },
      ...messages,
    ];
    await tester.pump(const Duration(seconds: 45));
    await tester.pumpAndSettle();
    expect(
        dot, findsOneWidget); // An open offstage thread does not mark it read.
    await tester.tap(chat);
    await tester.pumpAndSettle();
    expect(find.text('Another synthetic incoming message'), findsOneWidget);
    expect(dot, findsNothing);

    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(app('patient-a'));
    await tester.pumpAndSettle();
    expect(dot, findsNothing);
    await tester.pumpWidget(app('patient-b'));
    await tester.pumpAndSettle();
    expect(dot, findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
