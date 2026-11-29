import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/core/routes/app_routes.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/services/case_message_service.dart';
import 'package:oralyn/views/screens/auth/auth_screens.dart';
import 'package:oralyn/views/screens/doctors/doctor_account_screens.dart';

void main() {
  testWidgets('account choice opens each role route on a compact screen',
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
      onGenerateRoute: (settings) => MaterialPageRoute<void>(
        settings: settings,
        builder: (_) => Scaffold(body: Text(settings.name!)),
      ),
    ));

    for (final (label, route) in [
      ('Continue as Patient', AppRoutes.login),
      ('Continue as Doctor', AppRoutes.doctorLogin),
      ('Create a patient account', AppRoutes.register),
      ('Apply as Doctor', AppRoutes.doctorRegister),
      ('Admin sign in', AppRoutes.adminLogin),
    ]) {
      final action = find.text(label);
      await tester.scrollUntilVisible(action, 150);
      await tester.pumpAndSettle();
      await tester.tap(action);
      await tester.pumpAndSettle();
      expect(find.text(route), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
    }
    expect(find.text('Register as Admin'), findsNothing);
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
