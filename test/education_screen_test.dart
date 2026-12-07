import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/views/screens/education/education_screen.dart';

void main() {
  testWidgets(
      'Guide supports swipe and direct step selection on a compact phone',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 680);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          disableAnimations: true,
          textScaler: const TextScaler.linear(1.5),
        ),
        child: child!,
      ),
      home: const EducationScreen(),
    ));
    expect(find.text('Know Your Mouth'), findsOneWidget);
    final outer = find.byType(Scrollable).first;
    await tester.scrollUntilVisible(find.text('Step 1 of 4'), 300,
        scrollable: outer);
    await tester.scrollUntilVisible(find.byType(PageView), 120,
        scrollable: outer);
    await Scrollable.ensureVisible(tester.element(find.byType(PageView)),
        alignment: .3);
    await tester.pumpAndSettle();
    expect(find.text('Lips and gums'), findsOneWidget);
    await tester.drag(find.byType(PageView), const Offset(-220, 0));
    await tester.pumpAndSettle();
    expect(find.text('Step 2 of 4'), findsOneWidget);
    expect(find.text('Cheeks and palate'), findsOneWidget);

    final stepFour = find.byTooltip('Step 4: Neck and jaw');
    await tester.scrollUntilVisible(stepFour, 120, scrollable: outer);
    await tester.pumpAndSettle();
    await tester.tap(stepFour);
    await tester.pumpAndSettle();
    expect(find.text('Step 4 of 4'), findsOneWidget);
    expect(
        find.text('Notice any new lump, tenderness, or persistent swelling.'),
        findsOneWidget);

    final urgent = find.text(
        'Seek urgent medical help for severe swelling, uncontrolled bleeding, or difficulty breathing or swallowing.');
    await tester.scrollUntilVisible(urgent, 320, scrollable: outer);
    expect(urgent, findsOneWidget);
    final notice = find.text(
        'This educational content is general information and is not a substitute for advice from a qualified healthcare professional.');
    await tester.scrollUntilVisible(notice, 240, scrollable: outer);
    expect(notice, findsOneWidget);

    final reference =
        find.text('National Institute of Dental and Craniofacial Research');
    await tester.scrollUntilVisible(reference, 150, scrollable: outer);
    await tester.pumpAndSettle();
    await tester.tap(reference);
    await tester.pumpAndSettle();
    expect(find.text('Open official source'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
