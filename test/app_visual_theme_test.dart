import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/theme/app_colors.dart';
import 'package:oralyn/views/widgets/common/tab_transition.dart';

double _contrast(Color foreground, Color background) {
  final a = foreground.computeLuminance();
  final b = background.computeLuminance();
  return a > b ? (a + .05) / (b + .05) : (b + .05) / (a + .05);
}

void main() {
  test('small text and form outlines retain contrast on their surfaces', () {
    const textPairs = [
      (AppColors.text, AppColors.background),
      (AppColors.secondaryText, AppColors.paperTint),
      (AppColors.accent, AppColors.background),
      (Colors.white, AppColors.accent),
      (AppColors.primaryDark, AppColors.accentTint),
      (Colors.white, AppColors.ink),
      (AppColors.ink, AppColors.accentTint),
      (AppColors.warning, AppColors.warningSoft),
      (AppColors.danger, AppColors.dangerSoft),
      (AppColors.success, AppColors.successSoft),
    ];
    for (final (foreground, background) in textPairs) {
      expect(_contrast(foreground, background), greaterThanOrEqualTo(4.5));
    }
    expect(_contrast(AppColors.controlOutline, AppColors.surface),
        greaterThanOrEqualTo(3));
  });

  testWidgets('tab motion respects reduced motion and keeps form state',
      (tester) async {
    Widget app(int index, {bool reduceMotion = false}) => MaterialApp(
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(disableAnimations: reduceMotion),
            child: child!,
          ),
          home: Scaffold(
            body: TabTransition(
              index: index,
              child: IndexedStack(
                index: index,
                children: [TextFormField(), const Text('Second tab')],
              ),
            ),
          ),
        );

    Animation<double> opacity() => tester
        .widget<FadeTransition>(find
            .descendant(
              of: find.byType(TabTransition),
              matching: find.byType(FadeTransition),
            )
            .first)
        .opacity;

    await tester.pumpWidget(app(0));
    await tester.enterText(find.byType(TextFormField), 'Kept after tab change');
    await tester.pumpWidget(app(1));
    expect(opacity().value, lessThan(1));
    await tester.pumpWidget(app(0, reduceMotion: true));
    expect(opacity().value, 1);
    expect(find.text('Kept after tab change'), findsOneWidget);
  });
}
