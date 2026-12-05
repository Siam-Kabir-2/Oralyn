import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/routes/app_routes.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/data/mock/mock_data.dart';
import 'package:oralyn/models/screening_session.dart';
import 'package:oralyn/views/screens/home/main_shell.dart';
import 'package:oralyn/views/screens/messages/case_chat_screen.dart';
import 'package:oralyn/views/screens/profile/profile_screens.dart';
import 'package:oralyn/views/screens/result/result_screens.dart';

void main() {
  testWidgets(
      'home keeps screening reachable on compact screens with large text',
      (tester) async {
    tester.view.physicalSize = const Size(320, 680);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: const TextScaler.linear(1.6),
          disableAnimations: true,
        ),
        child: child!,
      ),
      home: MainShell(
        detailRouteFactory: (settings) {
          final label = switch (settings.name) {
            AppRoutes.preparation => 'Screening detail',
            AppRoutes.education => 'Oral Health Guide',
            AppRoutes.doctorSearch => 'Doctor Search',
            _ => null,
          };
          return label == null
              ? null
              : MaterialPageRoute<void>(
                  builder: (_) => Scaffold(body: Text(label)),
                );
        },
      ),
    ));
    await tester.pumpAndSettle();

    final notifications = tester.getRect(find.byTooltip('Notifications'));
    final profile = tester.getRect(find.byTooltip('Open profile'));
    expect(notifications.right, lessThanOrEqualTo(profile.left));
    final screening = tester.getRect(find.byTooltip('Start a screening'));
    var previousCenter = 0.0;
    for (final label in ['Home', 'History', 'Care', 'Chat']) {
      final tab = tester.getRect(find.text(label).last);
      expect(tab.center.dx, greaterThan(previousCenter));
      expect(tab.right, lessThan(screening.left));
      previousCenter = tab.center.dx;
    }
    expect(tester.takeException(), isNull);
    final featureAction = find.widgetWithText(FilledButton, 'Start screening');
    await tester.scrollUntilVisible(featureAction, 100);
    await Scrollable.ensureVisible(tester.element(featureAction),
        alignment: .5);
    await tester.pumpAndSettle();
    await tester.tap(featureAction);
    await tester.pumpAndSettle();
    expect(find.text('Screening detail'), findsOneWidget);
    expect(find.byTooltip('Start a screening'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    for (final (shortcut, destination) in [
      ('Oral health', 'Oral Health Guide'),
      ('Find care', 'Doctor Search'),
    ]) {
      final cardTitle = find.text(shortcut);
      await tester.scrollUntilVisible(cardTitle, 120);
      await Scrollable.ensureVisible(tester.element(cardTitle), alignment: .5);
      await tester.pumpAndSettle();
      expect(cardTitle.hitTestable(), findsOneWidget);
      await tester.tap(cardTitle);
      await tester.pumpAndSettle();
      expect(find.text(destination), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
    }
  });

  testWidgets('patient header opens notifications and profile, tab opens chat',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      home: const MainShell(),
    ));
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Open profile'));
    await tester.pumpAndSettle();
    expect(find.byType(ProfileScreen), findsOneWidget);
    expect(find.text('Chat'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Notifications'));
    await tester.pumpAndSettle();
    expect(find.text('Notifications'), findsOneWidget);
    expect(find.text('Sign in to view notifications'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    await tester.tap(find.text('Chat'));
    await tester.pumpAndSettle();
    final chat = tester
        .widget<CaseConversationsScreen>(find.byType(CaseConversationsScreen));
    expect(chat.isDoctor, isFalse);
    expect(chat.embedded, isTrue);
    expect(chat.active, isTrue);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byTooltip('Open profile'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('home care cards share a grid and text alignment',
      (tester) async {
    tester.view.physicalSize = const Size(393, 852);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      home: const MainShell(),
    ));
    await tester.pumpAndSettle();

    Finder cardFor(String title) => find.ancestor(
          of: find.text(title),
          matching: find.byType(Card),
        );
    final guide = tester.getRect(cardFor('Oral health'));
    final care = tester.getRect(cardFor('Find care'));
    expect(guide.size, care.size);
    expect(guide.top, care.top);
    expect(guide.right, lessThan(care.left));

    final guideTitle = tester.getTopLeft(find.text('Oral health'));
    final careTitle = tester.getTopLeft(find.text('Find care'));
    expect(guideTitle.dy, careTitle.dy);
    expect(tester.getTopLeft(find.text('Care guides')).dx, guideTitle.dx);
    expect(tester.getTopLeft(find.text('Verified doctors')).dx, careTitle.dx);
  });

  testWidgets('Patient bottom navigation stays visible on detail routes',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: MainShell(
        detailRouteFactory: (settings) {
          if (settings.name != AppRoutes.preparation) return null;
          return MaterialPageRoute<void>(
            builder: (_) => const Scaffold(body: Text('Screening detail')),
          );
        },
      ),
    ));
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Start a screening'));
    await tester.pumpAndSettle();
    expect(find.text('Screening detail'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('History'), findsOneWidget);
    expect(find.text('Care'), findsOneWidget);
    expect(find.text('Chat'), findsOneWidget);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Screening detail'), findsNothing);
    expect(find.text('Home'), findsOneWidget);

    await tester.tap(find.text('History').last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 80));
    expect(find.byIcon(Icons.home_outlined), findsOneWidget);
    expect(find.byIcon(Icons.home_rounded), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.home_rounded), findsNothing);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.home_rounded), findsOneWidget);
  });

  testWidgets('system Back from a screening result returns to prior page',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: MainShell(detailRouteFactory: (settings) {
        if (settings.name == AppRoutes.preparation) {
          return MaterialPageRoute<void>(
              builder: (context) => Scaffold(
                    body: TextButton(
                      onPressed: () =>
                          Navigator.pushNamed(context, AppRoutes.result),
                      child: const Text('Open result'),
                    ),
                  ));
        }
        if (settings.name == AppRoutes.result) {
          return MaterialPageRoute<void>(
              builder: (_) => ResultScreen(
                    outcome: ScreeningOutcome(result: MockData.results.first),
                  ));
        }
        return null;
      }),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Start a screening'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open result'));
    await tester.pumpAndSettle();
    expect(find.text('Screening result'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Open result'), findsOneWidget);
  });
}
