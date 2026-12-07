import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/services/care_service.dart';
import 'package:oralyn/views/widgets/case_documents_panel.dart';

void main() {
  testWidgets(
      'Prescription validates offscreen fields and preserves medication edits',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(360, 640);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetViewInsets);

    final submissions = <Map<String, dynamic>>[];
    final client = MockClient((request) async {
      expect(
          request.url.path, '/doctor/cases/fixture-assignment/prescriptions');
      submissions.add(jsonDecode(request.body) as Map<String, dynamic>);
      return http.Response('{}', 201);
    });
    addTearDown(client.close);
    final service = CareService(
      client: client,
      predictionEndpoint: Uri.parse('https://example.test/predict'),
      tokenProvider: () async => 'test-session',
    );
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      home: Builder(builder: (context) {
        return Scaffold(
          body: TextButton(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
              builder: (_) => CareFormScreen(
                assignmentId: 'fixture-assignment',
                prescription: true,
                careService: service,
              ),
            )),
            child: const Text('Open prescription'),
          ),
        );
      }),
    ));
    await tester.tap(find.text('Open prescription'));
    await tester.pumpAndSettle();

    final submit = find.text('Issue prescription');
    final diagnosis = find.widgetWithText(TextFormField, 'Clinical diagnosis');
    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();
    expect(submissions, isEmpty);
    expect(find.text('Required').hitTestable(), findsOneWidget);
    await tester.enterText(diagnosis, 'Synthetic diagnosis');

    final add = find.text('Add medication');
    await tester.ensureVisible(add);
    await tester.tap(add);
    await tester.pumpAndSettle();
    await tester.ensureVisible(add);
    await tester.tap(add);
    await tester.pumpAndSettle();
    final names = find.widgetWithText(TextFormField, 'Name and strength');
    final directions = find.widgetWithText(TextFormField, 'Directions');
    await tester.enterText(names.last, 'Synthetic medication');

    tester.view.viewInsets = const FakeViewPadding(bottom: 220);
    await tester.pumpAndSettle();
    await tester.ensureVisible(directions.last);
    await tester.enterText(directions.last, 'First line\nSecond line');
    await tester.pumpAndSettle();
    expect(directions.last.hitTestable(), findsOneWidget);

    tester.view.resetViewInsets();
    await tester.pumpAndSettle();
    final remove = find.byTooltip('Remove medication 1');
    await tester.ensureVisible(remove);
    await tester.tap(remove);
    await tester.pumpAndSettle();
    expect(names, findsOneWidget);
    expect(tester.widget<TextFormField>(names).controller?.text,
        'Synthetic medication');
    expect(tester.widget<TextFormField>(directions).controller?.text,
        'First line\nSecond line');

    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();
    expect(submissions, hasLength(1));
    expect(submissions.single['diagnosis'], 'Synthetic diagnosis');
    expect(submissions.single['medications'], [
      {'name': 'Synthetic medication', 'directions': 'First line\nSecond line'},
    ]);
    expect(tester.takeException(), isNull);
  });
}
