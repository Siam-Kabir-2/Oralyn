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
              const Expanded(child: SectionHeader(title: 'Screening images')),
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
              ClipRRect(
                borderRadius: BorderRadius.circular(AppRadius.control),
                child: AspectRatio(
                  aspectRatio: 1.38,
                  child: ColoredBox(
                    color: AppColors.surfaceMuted,
                    child: Image.memory(bytes,
                        fit: BoxFit.contain,
                        semanticLabel: caption,
                        errorBuilder: (_, __, ___) => const _UnavailableImage(
                            message: 'This image could not be displayed')),
                  ),
                ),
              ),
            if (widget.overlay != null) ...[
              const SizedBox(height: AppSpace.gap),
              if (overlayVisible)
                Text(caption, style: Theme.of(context).textTheme.titleMedium),
              Text(
                  'The heatmap highlights image regions that influenced the model’s prediction. It does not define the boundaries of a lesion.',
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ],
        ),
      ),
    );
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
      backgroundColor: AppColors.background,
      child: Scaffold(
        appBar: AppBar(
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
                        child: Text('This image could not be displayed.')))),
          ),
        ),
      ),
    ),
  );
}
