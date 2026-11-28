import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/theme/app_artwork.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/views/widgets/common/screening_image_panel.dart';

void main() {
  testWidgets('saved analysis can show original, select heatmap and enlarge it',
      (tester) async {
    tester.view.physicalSize = const Size(320, 680);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final original = File(AppArtwork.screening).readAsBytesSync();
    final overlay = File(AppArtwork.camera).readAsBytesSync();

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: const TextScaler.linear(1.6)),
        child: child!,
      ),
      home: Scaffold(
        body: ListView(children: [
          ScreeningImagePanel(
              original: original,
              overlay: overlay,
              overlayLabel: 'Model attention'),
        ]),
      ),
    ));

    Image currentPhoto() => tester.widget<Image>(find.byType(Image).last);
    expect(currentPhoto().semanticLabel, 'Original oral photo');
    await tester.tap(find.text('AI heatmap'));
    await tester.pumpAndSettle();
    expect(currentPhoto().semanticLabel, 'Model attention');

    await tester.tap(find.byTooltip('Enlarge image'));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsOneWidget);
    await tester.tap(find.byTooltip('Close image'));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('missing heatmap does not add an inactive heatmap control',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(body: ScreeningImagePanel()),
    ));
    expect(find.text('AI heatmap'), findsNothing);
    expect(find.text('Screening image unavailable'), findsOneWidget);
    expect(find.byTooltip('Enlarge image'), findsNothing);
  });
}
