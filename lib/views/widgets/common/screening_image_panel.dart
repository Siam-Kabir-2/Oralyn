import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'app_components.dart';

class ScreeningImagePanel extends StatefulWidget {
  const ScreeningImagePanel(
      {super.key,
      this.original,
      this.overlay,
      this.overlayLabel = 'Visual explanation'});

  final Uint8List? original;
  final Uint8List? overlay;
  final String overlayLabel;

  @override
  State<ScreeningImagePanel> createState() => _ScreeningImagePanelState();
}

class _ScreeningImagePanelState extends State<ScreeningImagePanel> {
  bool _showOverlay = false;

  @override
  Widget build(BuildContext context) {
    final overlayVisible =
        widget.overlay != null && (_showOverlay || widget.original == null);
    final bytes = overlayVisible ? widget.overlay : widget.original;
    final caption =
        overlayVisible ? widget.overlayLabel : 'Original oral photo';

    return Card(
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.medium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              const Expanded(child: SectionHeader(title: 'Screening photo')),
              if (bytes != null)
                IconButton(
                  tooltip: 'Enlarge image',
                  onPressed: () => showScreeningImage(context, bytes, caption),
                  icon: const Icon(Icons.open_in_full_rounded, size: 20),
                ),
            ]),
            if (widget.overlay != null && widget.original != null) ...[
              Wrap(
                spacing: AppSpace.small,
                runSpacing: AppSpace.micro,
                children: [
                  ChoiceChip(
                      label: const Text('Original photo'),
                      selected: !overlayVisible,
                      onSelected: (_) => setState(() => _showOverlay = false)),
                  ChoiceChip(
                      label: const Text('AI heatmap'),
                      selected: overlayVisible,
                      onSelected: (_) => setState(() => _showOverlay = true)),
                ],
              ),
              const SizedBox(height: AppSpace.small),
            ],
            if (bytes == null)
              const _UnavailableImage(message: 'Screening image unavailable')
            else
              ScreeningPhotoFrame(bytes: bytes, label: caption),
            if (overlayVisible) ...[
              const SizedBox(height: AppSpace.gap),
              Text(
                  'The heatmap shows what influenced the model. It cannot identify lesion boundaries.',
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ],
        ),
      ),
    );
  }
}

/// Sizes the frame to the full photo within the available width and height.
class ScreeningPhotoFrame extends StatefulWidget {
  const ScreeningPhotoFrame({
    super.key,
    required this.bytes,
    required this.label,
    this.maxHeight,
    this.expandable = false,
  });

  final Uint8List bytes;
  final String label;
  final double? maxHeight;
  final bool expandable;

  @override
  State<ScreeningPhotoFrame> createState() => _ScreeningPhotoFrameState();
}

class _ScreeningPhotoFrameState extends State<ScreeningPhotoFrame> {
  ImageStream? _stream;
  double? _ratio;
  bool _failed = false;
  late final _listener = ImageStreamListener(_onImage, onError: _onError);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _resolveImage();
  }

  @override
  void didUpdateWidget(covariant ScreeningPhotoFrame oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.bytes != widget.bytes) _resolveImage();
  }

  void _resolveImage() {
    final stream = MemoryImage(widget.bytes)
        .resolve(createLocalImageConfiguration(context));
    if (_stream?.key == stream.key) return;
    _stream?.removeListener(_listener);
    _stream = stream;
    _ratio = null;
    _failed = false;
    stream.addListener(_listener);
  }

  void _onImage(ImageInfo info, bool synchronous) {
    final ratio = info.image.width / info.image.height;
    info.dispose();
    if (_ratio == ratio) return;
    if (synchronous) {
      _ratio = ratio;
    } else if (mounted) {
      setState(() => _ratio = ratio);
    }
  }

  void _onError(Object error, StackTrace? stackTrace) {
    if (mounted) setState(() => _failed = true);
  }

  @override
  void dispose() {
    _stream?.removeListener(_listener);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_failed) {
      return const _UnavailableImage(
          message: 'This image could not be displayed');
    }
    final ratio = _ratio;
    if (ratio == null) {
      return Semantics(
        label: 'Loading photo',
        child: const SizedBox(
          height: 112,
          child: Center(
              child: Icon(Icons.photo_outlined, color: AppColors.disabled)),
        ),
      );
    }

    final heightLimit = widget.maxHeight ??
        math.min(440.0, MediaQuery.sizeOf(context).height * .53);
    return LayoutBuilder(builder: (context, constraints) {
      final height = math.min(heightLimit, constraints.maxHeight);
      final width = math.min(constraints.maxWidth, height * ratio);
      return Center(
        heightFactor: 1,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.feature),
          child: SizedBox(
            width: width,
            height: width / ratio,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Image.memory(widget.bytes,
                    fit: BoxFit.contain, semanticLabel: widget.label),
                if (widget.expandable)
                  PositionedDirectional(
                    top: AppSpace.micro,
                    end: AppSpace.micro,
                    child: IconButton.filled(
                      tooltip: 'Enlarge image',
                      style: IconButton.styleFrom(
                        backgroundColor:
                            AppColors.brandNavy.withValues(alpha: .84),
                        foregroundColor: Colors.white,
                      ),
                      icon: const Icon(Icons.open_in_full_rounded, size: 18),
                      onPressed: () => showScreeningImage(
                          context, widget.bytes, widget.label),
                    ),
                  ),
              ],
            ),
          ),
        ),
      );
    });
  }
}

class _UnavailableImage extends StatelessWidget {
  const _UnavailableImage({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpace.gap),
        decoration: BoxDecoration(
          color: AppColors.tintedSurface,
          borderRadius: BorderRadius.circular(AppRadius.control),
        ),
        child: Row(
          children: [
            const Icon(Icons.image_not_supported_outlined,
                color: AppColors.primaryDark, size: 20),
            const SizedBox(width: AppSpace.small),
            Expanded(
                child: Text(message,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppColors.primaryDark,
                        ))),
          ],
        ),
      );
}

void showScreeningImage(BuildContext context, Uint8List bytes, String label) {
  showDialog<void>(
    context: context,
    builder: (context) => Dialog.fullscreen(
      backgroundColor: AppColors.text,
      child: Scaffold(
        backgroundColor: AppColors.text,
        appBar: AppBar(
            backgroundColor: AppColors.text,
            foregroundColor: AppColors.surface,
            titleTextStyle: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(color: AppColors.surface),
            shape: const Border(),
            title: Text(label),
            leading: IconButton(
              tooltip: 'Close image',
              icon: const Icon(Icons.close_rounded),
              onPressed: () => Navigator.pop(context),
            )),
        body: SafeArea(
          child: InteractiveViewer(
            maxScale: 5,
            child: Center(
                child: Image.memory(bytes,
                    fit: BoxFit.contain,
                    semanticLabel: label,
                    errorBuilder: (_, __, ___) => const Center(
                        child: Text('This image could not be displayed.',
                            style: TextStyle(color: AppColors.surface))))),
          ),
        ),
      ),
    ),
  );
}
