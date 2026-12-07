import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/theme/app_artwork.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/models/screening_result.dart';
import 'package:oralyn/services/screening_history_service.dart';
import 'package:oralyn/views/screens/history/history_screens.dart';
import 'package:oralyn/views/widgets/common/screening_image_panel.dart';

class _HistoryImages extends Fake implements ScreeningHistoryRepository {
  _HistoryImages(this.photo);

  final Uint8List photo;

  @override
  Future<Uint8List> loadAsset(String path) async => photo;
}

Future<Uint8List> _photo(int width, int height) async {
  final recorder = ui.PictureRecorder();
  ui.Canvas(recorder).drawColor(Colors.blue, BlendMode.src);
  final picture = recorder.endRecording();
  final image = await picture.toImage(width, height);
  try {
    return (await image.toByteData(format: ui.ImageByteFormat.png))!
        .buffer
        .asUint8List();
  } finally {
    image.dispose();
    picture.dispose();
  }
}

void main() {
  testWidgets('saved analysis can show original, select heatmap and enlarge it',
      (tester) async {
    tester.view.physicalSize = const Size(320, 680);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final original = File(AppArtwork.screening).readAsBytesSync();
    final overlay = File(AppArtwork.camera).readAsBytesSync();
    await tester.pumpWidget(const MaterialApp(home: Scaffold()));
    final context = tester.element(find.byType(Scaffold));
    await tester.runAsync(() async {
      await precacheImage(MemoryImage(original), context);
      await precacheImage(MemoryImage(overlay), context);
    });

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

  testWidgets('photo frames fit both orientations without letterboxing',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold()));
    final context = tester.element(find.byType(Scaffold));
    final photos = (await tester.runAsync(() async {
      final portrait = await _photo(80, 160);
      final landscape = await _photo(160, 80);
      await precacheImage(MemoryImage(portrait), context);
      await precacheImage(MemoryImage(landscape), context);
      return (portrait, landscape);
    }))!;

    Future<void> show(Uint8List bytes) => tester.pumpWidget(MaterialApp(
          home: Scaffold(
            body: Center(
              child: SizedBox(
                width: 320,
                child: ScreeningPhotoFrame(
                  bytes: bytes,
                  label: 'Test screening photo',
                  maxHeight: 240,
                ),
              ),
            ),
          ),
        ));

    final frame = find.byType(Image);
    await show(photos.$1);
    expect(tester.getSize(frame), const Size(120, 240));
    await show(photos.$2);
    expect(tester.getSize(frame), const Size(320, 160));
    expect(tester.widget<Image>(frame).fit, BoxFit.contain);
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

  testWidgets('History expands and collapses the heatmap with reduced motion',
      (tester) async {
    await tester.pumpWidget(
        MaterialApp(theme: AppTheme.light, home: const Scaffold()));
    final context = tester.element(find.byType(Scaffold));
    final bytes = (await tester.runAsync(() async {
      final image = await _photo(80, 120);
      await precacheImage(MemoryImage(image), context);
      return image;
    }))!;
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(disableAnimations: true),
        child: child!,
      ),
      home: HistoryDetailScreen(
        repository: _HistoryImages(bytes),
        result: ScreeningResult(
          id: 'fixture-screening',
          date: DateTime(2026, 12, 6),
          category: LesionCategory.healthy,
          risk: RiskLevel.lowConcern,
          confidence: 0.9,
          status: 'Low Concern',
          summary: 'Synthetic screening',
          recommendation: 'Synthetic recommendation',
          imagePath: '/fixture/original',
          gradCamAssetPath: '/fixture/gradcam',
        ),
      ),
    ));
    await tester.pumpAndSettle();
    final toggle = find.text('Visual explanation');
    await tester.scrollUntilVisible(toggle, 120);
    final heatmap = find.byWidgetPredicate(
      (widget) =>
          widget is ScreeningPhotoFrame && widget.label == 'AI attention overlay',
    );
    expect(heatmap, findsNothing);
    await tester.tap(toggle);
    await tester.pumpAndSettle();
    expect(heatmap, findsWidgets);
    expect(find.byType(AnimatedCrossFade), findsNothing);
    await tester.tap(toggle);
    await tester.pumpAndSettle();
    expect(heatmap, findsNothing);
    expect(tester.takeException(), isNull);
  });
}
