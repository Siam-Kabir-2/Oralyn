import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/data/mock/mock_data.dart';
import 'package:oralyn/views/screens/onboarding/onboarding_screens.dart';
import 'package:oralyn/models/screening_session.dart';
import 'package:oralyn/views/screens/result/result_screens.dart';
import 'package:flutter/material.dart';

void main() {
  testWidgets('renders the Oralyn onboarding flow', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: OnboardingScreen()));

    expect(find.text('Understand oral changes earlier'), findsOneWidget);
  });

  testWidgets('keeps the medical screening disclaimer visible', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: ResultScreen(
          outcome: ScreeningOutcome(result: MockData.results.first),
        ),
      ),
    );

    final disclaimer = find.textContaining(
        'AI-assisted screening results are not a medical diagnosis');
    expect(disclaimer.hitTestable(), findsOneWidget);
    final nextSteps = find.text('What happens next');
    await tester.scrollUntilVisible(nextSteps, 220,
        scrollable: find.byType(Scrollable).first);
    await Scrollable.ensureVisible(tester.element(nextSteps), alignment: .4);
    await tester.pumpAndSettle();
    expect(nextSteps.hitTestable(), findsOneWidget);
  });
}
