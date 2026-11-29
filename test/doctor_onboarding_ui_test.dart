import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/services/case_message_service.dart';
import 'package:oralyn/views/screens/auth/auth_screens.dart';
import 'package:oralyn/views/screens/doctors/doctor_account_screens.dart';

void main() {
  testWidgets('professional roles stay reachable with large text',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 620);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: const TextScaler.linear(1.5),
        ),
        child: child!,
      ),
      home: const AuthChoiceScreen(),
    ));

    final access = find.text('Doctor and Admin access');
    await tester.ensureVisible(access);
    await tester.tap(access);
    await tester.pumpAndSettle();
    expect(find.text('Continue as Doctor'), findsOneWidget);
    expect(find.text('Apply as Doctor'), findsOneWidget);
    expect(find.text('Admin sign in'), findsOneWidget);
    expect(find.text('Register as Admin'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Professional access'), findsNothing);
    expect(access, findsOneWidget);
  });

  testWidgets('Doctor messages shows a private assigned-case empty state',
      (tester) async {
    final service = CaseMessageService(
      client: MockClient((_) async => http.Response('{"items":[]}', 200)),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: DoctorMessagesScreen(service: service),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Patient conversations'), findsOneWidget);
    expect(find.text('No conversations yet'), findsOneWidget);
    expect(find.textContaining('not an emergency service'), findsOneWidget);
    expect(find.textContaining('Coming Soon'), findsNothing);
    service.close();
  });

  testWidgets('Doctor can open and close message details', (tester) async {
    final service = CaseMessageService(
      client: MockClient((_) async => http.Response('{"items":[]}', 200)),
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'synthetic-session',
    );
    await tester.pumpWidget(MaterialApp(
      home: DoctorMessagesScreen(service: service),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Message details'));
    await tester.pumpAndSettle();
    expect(
        find.text(
            'Only the Patient and assigned verified Doctor can read these messages.'),
        findsOneWidget);
    await tester.tap(find.byTooltip('Close details'));
    await tester.pumpAndSettle();
    expect(find.text('Assigned case only'), findsNothing);
    service.close();
  });
}
