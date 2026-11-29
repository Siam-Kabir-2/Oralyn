import 'dart:convert';
import 'dart:math';
import 'dart:ui' as ui;

import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../../../controllers/screening_controller.dart';
import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_artwork.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../models/screening_result.dart';
import '../../../models/screening_session.dart';
import '../../../services/screening_api_service.dart';
import '../../../services/screening_history_service.dart';
import '../../../services/screening_history_updates.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/artwork_stage.dart';
import '../../widgets/common/illustrated_intro.dart';
import '../../widgets/common/paper_surface.dart';

class ScreeningPreparationScreen extends StatefulWidget {
  const ScreeningPreparationScreen({super.key});

  @override
  State<ScreeningPreparationScreen> createState() =>
      _ScreeningPreparationScreenState();
}

class _ScreeningPreparationScreenState
    extends State<ScreeningPreparationScreen> {
  bool saveToHistory = true;

  static const _instructions = [
    (
      Icons.cleaning_services_outlined,
      'Clean the camera lens',
      'A quick wipe prevents haze and glare.'
    ),
    (
      Icons.wb_sunny_outlined,
      'Use bright, even light',
      'Stand near a window or use a cool white room light.'
    ),
    (
      Icons.pan_tool_alt_outlined,
      'Keep your phone steady',
      'Use both hands and ask someone you trust for help if needed.'
    ),
    (
      Icons.center_focus_strong_outlined,
      'Fill the guide with the area',
      'Move closer instead of using digital zoom.'
    ),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
            centerTitle: true, title: const Text('Screening preparation')),
        body: PaperSurface(
          child: SafeArea(
            child: Column(children: [
              Expanded(
                  child: ListView(
                padding: const EdgeInsets.fromLTRB(AppSpace.page,
                    AppSpace.small, AppSpace.page, AppSpace.section),
                children: [
                  const _PreparationHero(),
                  const SizedBox(height: AppSpace.section),
                  const SectionHeader(title: 'Before you take a photo'),
                  const SizedBox(height: AppSpace.gap),
                  for (final instruction in _instructions)
                    Padding(
                      padding: const EdgeInsets.only(bottom: AppSpace.small),
                      child: _Instruction(
                        icon: instruction.$1,
                        title: instruction.$2,
                        subtitle: instruction.$3,
                      ),
                    ),
                  const SizedBox(height: 11),
                  const SectionHeader(title: 'Photo privacy'),
                  const SizedBox(height: 8),
                  Card(
                    child: Column(
                      children: [
                        SwitchListTile.adaptive(
                          contentPadding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 6),
                          value: saveToHistory,
                          onChanged: (value) =>
                              setState(() => saveToHistory = value),
                          title: const Text('Save screening automatically'),
                          subtitle: const Text(
                              'Save the image and result to your private History after analysis.'),
                        ),
                        const Divider(height: 1, indent: 15, endIndent: 15),
                        const _PrivacyNote(),
                      ],
                    ),
                  ),
                ],
              )),
              Container(
                width: double.infinity,
                decoration: const BoxDecoration(
                  color: AppColors.surface,
                  border: Border(top: BorderSide(color: AppColors.divider)),
                ),
                padding: const EdgeInsets.fromLTRB(22, 12, 22, 14),
                child: PrimaryButton(
                  label: 'Open Camera',
                  onPressed: () => Navigator.pushNamed(
                      context, AppRoutes.capture,
                      arguments: saveToHistory),
                  icon: Icons.camera_alt_outlined,
                ),
              ),
            ]),
          ),
        ),
      );
}

class _PreparationHero extends StatelessWidget {
  const _PreparationHero();

  @override
  Widget build(BuildContext context) => const IllustratedIntro(
        asset: AppArtwork.camera,
        title: 'Take a clear oral photo',
        description:
            'Center the area inside your mouth so it is clearly visible.',
        artSize: 155,
      );
}

class _Instruction extends StatelessWidget {
  const _Instruction(
      {required this.icon, required this.title, required this.subtitle});

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.control),
        border: Border.all(color: AppColors.surfaceOutline),
        boxShadow: AppShadows.card,
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(
            horizontal: AppSpace.gap, vertical: AppSpace.micro),
        leading: CircleAvatar(
          radius: 17,
          backgroundColor: AppColors.illustrationWash,
          foregroundColor: AppColors.primaryDark,
          child: Icon(icon, size: 17),
        ),
        title: Text(title,
            style: type.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
        subtitle: Text(subtitle, style: type.bodySmall),
      ),
    );
  }
}

class _PrivacyNote extends StatelessWidget {
  const _PrivacyNote();
  @override
  Widget build(BuildContext context) => const Padding(
        padding: EdgeInsets.all(14),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(Icons.lock_outline_rounded, color: AppColors.accent, size: 20),
          SizedBox(width: 10),
          Expanded(
              child: Text(
                  'Your photo is sent to the configured screening service for analysis. If you choose private saving, the image and result are stored in your account History.',
                  style: TextStyle(fontSize: 13.5, height: 1.4))),
        ]),
      );
}

class CaptureScreen extends StatefulWidget {
  const CaptureScreen({super.key, this.saveToHistory = true});
  final bool saveToHistory;
  @override
  State<CaptureScreen> createState() => _CaptureScreenState();
}

class _CaptureScreenState extends State<CaptureScreen> {
  final ImagePicker _picker = ImagePicker();
  bool _opening = false;
  bool _attemptedAutomaticOpen = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _recoverOrOpen());
  }

  Future<void> _recoverOrOpen() async {
    if (_attemptedAutomaticOpen) return;
    _attemptedAutomaticOpen = true;
    try {
      final response = await _picker.retrieveLostData();
      final files = response.files;
      if (files != null && files.isNotEmpty) {
        await _handleFile(files.first, fromCamera: true);
        return;
      }
    } catch (_) {
      // Lost-data recovery is not supported on every platform.
    }
    if (mounted) await _pick(ImageSource.camera);
  }

  Future<void> _pick(ImageSource source) async {
    if (_opening) return;
    setState(() {
      _opening = true;
      _message = null;
    });
    try {
      final file = await _picker.pickImage(
        source: source,
        preferredCameraDevice: CameraDevice.rear,
        imageQuality: 88,
        maxWidth: 1600,
        maxHeight: 1600,
        requestFullMetadata: false,
      );
      if (file == null) {
        if (mounted)
          setState(() => _message = 'No photo selected. Try again when ready.');
        return;
      }
      await _handleFile(file, fromCamera: source == ImageSource.camera);
    } on PredictionException catch (error) {
      if (mounted) setState(() => _message = error.userMessage);
    } on PlatformException catch (error) {
      if (!mounted) return;
      final code = error.code.toLowerCase();
      final denied = code.contains('denied') || code.contains('access');
      final sourceName =
          source == ImageSource.camera ? 'camera' : 'photo library';
      setState(() => _message = denied
          ? 'Allow access to your $sourceName in your phone settings, or use the other photo option.'
          : 'The $sourceName could not open. Try again or use the other photo option.');
    } catch (_) {
      if (mounted)
        setState(() => _message =
            'We could not read that image. Please try another photo.');
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  Future<void> _handleFile(XFile file, {required bool fromCamera}) async {
    if (await file.length() > ScreeningApiService.maxUploadBytes) {
      if (mounted) {
        setState(() => _message =
            'This image is larger than 10 MB. Please choose a smaller photo.');
      }
      return;
    }
    final bytes = await file.readAsBytes();
    if (bytes.isEmpty) throw StateError('Empty image');
    if (!mounted) return;
    if (bytes.lengthInBytes > ScreeningApiService.maxUploadBytes) {
      setState(() => _message =
          'This image is larger than 10 MB. Please choose a smaller photo.');
      return;
    }
    final photo = ScreeningPhoto(
      bytes: bytes,
      name: file.name,
      fromCamera: fromCamera,
      qualityWarning: bytes.lengthInBytes < 45000,
      saveToHistory: widget.saveToHistory,
    );
    ScreeningApiService.checkUploadFormat(photo);
    final codec = await ui.instantiateImageCodec(bytes, targetWidth: 48);
    try {
      final preview = await codec.getNextFrame();
      preview.image.dispose();
    } finally {
      codec.dispose();
    }
    if (!mounted) return;
    await Navigator.pushNamed(context, AppRoutes.preview, arguments: photo);
  }

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Add an oral photo')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
              AppSpace.page, AppSpace.small, AppSpace.page, AppSpace.section),
          children: [
            const AppHeader(
              title: 'Add a photo of the area',
              subtitle:
                  'Use your camera or choose a clear photo from your gallery.',
            ),
            const SizedBox(height: AppSpace.section),
            CustomPaint(
              foregroundPainter: const _UploadOutline(),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.illustrationWash,
                  borderRadius: BorderRadius.circular(AppRadius.feature),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(AppSpace.medium),
                  child: Column(
                    children: [
                      const ArtworkStage(asset: AppArtwork.camera, size: 150),
                      const SizedBox(height: AppSpace.small),
                      Text(
                          _opening
                              ? 'Opening your photo source…'
                              : 'Keep the area in focus',
                          textAlign: TextAlign.center,
                          style: type.titleMedium),
                      const SizedBox(height: AppSpace.micro),
                      Text('Use bright, even light and hold the phone steady.',
                          textAlign: TextAlign.center, style: type.bodySmall),
                      if (_opening) ...[
                        const SizedBox(height: AppSpace.gap),
                        const LinearProgressIndicator(),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            if (_message case final String message) ...[
              const SizedBox(height: AppSpace.medium),
              Semantics(
                liveRegion: true,
                child: Card(
                  child: ListTile(
                    leading: const Icon(Icons.info_outline_rounded,
                        color: AppColors.primaryDark),
                    title: Text(message, style: type.bodyMedium),
                  ),
                ),
              ),
            ],
            const SizedBox(height: AppSpace.section),
            PrimaryButton(
                label: 'Take photo',
                icon: Icons.camera_alt_outlined,
                onPressed: _opening ? null : () => _pick(ImageSource.camera)),
            const SizedBox(height: AppSpace.small),
            SizedBox(
                width: double.infinity,
                child: SecondaryButton(
                  label: 'Choose from gallery',
                  icon: Icons.photo_library_outlined,
                  onPressed: _opening ? null : () => _pick(ImageSource.gallery),
                )),
          ],
        ),
      ),
    );
  }
}

class _UploadOutline extends CustomPainter {
  const _UploadOutline();

  @override
  void paint(Canvas canvas, Size size) {
    final bounds = (Offset.zero & size).deflate(.75);
    final path = Path()
      ..addRRect(RRect.fromRectAndRadius(
          bounds, const Radius.circular(AppRadius.feature)));
    final paint = Paint()
      ..color = AppColors.controlOutline
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (final metric in path.computeMetrics()) {
      for (var start = 0.0; start < metric.length; start += 10) {
        canvas.drawPath(
            metric.extractPath(start, min(start + 5, metric.length)), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_UploadOutline oldDelegate) => false;
}

class ImagePreviewScreen extends StatelessWidget {
  const ImagePreviewScreen({super.key, this.photo});
  final ScreeningPhoto? photo;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Review photo')),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
                AppSpace.page, AppSpace.small, AppSpace.page, AppSpace.section),
            children: [
              const AppHeader(
                  title: 'Review your oral photo',
                  subtitle:
                      'Check that the area is sharp, centered, and fully visible.'),
              const SizedBox(height: AppSpace.section),
              ClipRRect(
                borderRadius: BorderRadius.circular(AppRadius.feature),
                child: AspectRatio(
                  aspectRatio: 1,
                  child: ColoredBox(
                    color: AppColors.illustrationWash,
                    child: photo == null
                        ? const AppImagePlaceholder(
                            height: 260,
                            label: 'No photo selected',
                            icon: Icons.photo_outlined)
                        : Image.memory(photo!.bytes,
                            fit: BoxFit.contain,
                            gaplessPlayback: true,
                            semanticLabel: 'Selected oral screening photo'),
                  ),
                ),
              ),
              const SizedBox(height: AppSpace.section),
              PrimaryButton(
                  label: 'Use photo',
                  icon: Icons.check_rounded,
                  onPressed: photo == null
                      ? null
                      : () => Navigator.pushNamed(context, AppRoutes.quality,
                          arguments: photo)),
              const SizedBox(height: AppSpace.small),
              SecondaryButton(
                  label: 'Choose another photo',
                  icon: Icons.refresh_rounded,
                  onPressed: () => Navigator.pop(context)),
              if (photo != null)
                TextButton.icon(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.delete_outline_rounded),
                    label: const Text('Remove photo')),
            ],
          ),
        ),
      );
}

class QualityCheckScreen extends StatelessWidget {
  const QualityCheckScreen({super.key, this.photo});
  final ScreeningPhoto? photo;

  @override
  Widget build(BuildContext context) {
    final selected = photo;
    final warning = selected?.qualityWarning ?? false;
    return Scaffold(
      appBar: AppBar(title: const Text('Photo quality')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
              AppSpace.page, AppSpace.small, AppSpace.page, AppSpace.section),
          children: [
            AppHeader(
              title: selected == null
                  ? 'No photo selected'
                  : warning
                      ? 'A clearer photo may help'
                      : 'Ready to screen',
              subtitle: selected == null
                  ? 'Go back and choose an oral photo to continue.'
                  : warning
                      ? 'This file is small, so it may show less detail. You can choose another photo or continue.'
                      : 'Check the photo below before sending it for AI-assisted screening.',
            ),
            if (selected != null) ...[
              const SizedBox(height: AppSpace.section),
              ClipRRect(
                borderRadius: BorderRadius.circular(AppRadius.feature),
                child: AspectRatio(
                  aspectRatio: 1.35,
                  child: ColoredBox(
                    color: AppColors.illustrationWash,
                    child: Image.memory(selected.bytes,
                        fit: BoxFit.contain,
                        semanticLabel: 'Oral photo ready for screening'),
                  ),
                ),
              ),
              const SizedBox(height: AppSpace.medium),
              Card(
                child: ListTile(
                  leading: Icon(
                      warning
                          ? Icons.info_outline_rounded
                          : Icons.check_circle_outline_rounded,
                      color: warning ? AppColors.warning : AppColors.success),
                  title:
                      Text(warning ? 'Low file detail' : 'Photo file accepted'),
                  subtitle: const Text(
                      'Check that the area is clear, well lit, and fully visible.'),
                ),
              ),
              const SizedBox(height: AppSpace.section),
              PrimaryButton(
                  label: 'Start Screening',
                  icon: Icons.center_focus_strong_rounded,
                  onPressed: () => Navigator.pushNamed(
                      context, AppRoutes.analysis,
                      arguments: selected)),
            ],
            const SizedBox(height: AppSpace.small),
            SecondaryButton(
                label: 'Choose another photo',
                icon: Icons.photo_library_outlined,
                onPressed: () => Navigator.popUntil(
                    context,
                    (route) =>
                        route.isFirst ||
                        route.settings.name == AppRoutes.capture)),
          ],
        ),
      ),
    );
  }
}

class AnalysisScreen extends StatefulWidget {
  const AnalysisScreen(
      {super.key,
      this.photo,
      this.screeningController,
      this.historyRepository,
      this.ownerIdProvider});
  final ScreeningPhoto? photo;
  final ScreeningController? screeningController;
  final ScreeningHistoryRepository? historyRepository;
  final String? Function(BuildContext)? ownerIdProvider;
  @override
  State<AnalysisScreen> createState() => _AnalysisScreenState();
}

class _AnalysisScreenState extends State<AnalysisScreen> {
  late final controller = widget.screeningController ?? ScreeningController();
  late final historyRepository =
      widget.historyRepository ?? ScreeningHistoryApiRepository();
  late final String idempotencyKey =
      'mobile_${base64UrlEncode(List<int>.generate(18, (_) => Random.secure().nextInt(256))).replaceAll('=', '')}';
  bool _saving = false;
  int _attempt = 0;
  bool _submitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _analyze();
  }

  Future<void> _analyze() async {
    if (_submitting) return;
    final photo = widget.photo;
    if (photo == null) {
      setState(() => _errorMessage =
          'No image was selected. Go back and choose an oral photo first.');
      return;
    }

    final attempt = ++_attempt;
    final ownerId =
        widget.ownerIdProvider?.call(context) ?? ClerkAuth.userOf(context)?.id;
    setState(() {
      _submitting = true;
      _errorMessage = null;
      _saving = false;
    });
    try {
      final result = await controller.analyze(photo);
      if (!mounted || attempt != _attempt) return;
      String? savedScreeningId;
      ScreeningResult? savedRecord;
      String? saveError;
      if (photo.saveToHistory) {
        setState(() => _saving = true);
        final currentOwner = widget.ownerIdProvider?.call(context) ??
            ClerkAuth.userOf(context)?.id;
        if (ownerId == null || currentOwner != ownerId) {
          saveError = 'Your account changed. This result was not saved.';
        } else {
          try {
            final stored = await historyRepository.save(
              photo,
              idempotencyKey: idempotencyKey,
            );
            savedScreeningId = stored.id;
            savedRecord = stored;
            ScreeningHistoryUpdates.instance.saved();
          } on ScreeningHistoryException catch (error) {
            saveError = error.message;
          } catch (_) {
            saveError =
                'Could not save this result. Retry from the result screen.';
          }
        }
      }
      if (!mounted || attempt != _attempt) return;
      await Navigator.pushReplacementNamed(context, AppRoutes.result,
          arguments: ScreeningOutcome(
            result: result,
            photo: photo,
            savedScreeningId: savedScreeningId,
            savedRecord: savedRecord,
            saveError: saveError,
            idempotencyKey: idempotencyKey,
            ownerId: ownerId,
          ));
    } on PredictionException catch (error) {
      if (mounted && attempt == _attempt) {
        setState(() => _errorMessage = error.userMessage);
      }
    } catch (_) {
      if (mounted && attempt == _attempt) {
        setState(() => _errorMessage =
            'Something went wrong while analyzing the image. Please try again.');
      }
    } finally {
      if (mounted && attempt == _attempt) {
        setState(() => _submitting = false);
      }
    }
  }

  Future<void> _updateServerUrl() async {
    final updated = await Navigator.pushNamed<bool>(
      context,
      AppRoutes.apiSettings,
    );
    if (updated == true && mounted) await _analyze();
  }

  @override
  void dispose() {
    if (widget.screeningController == null) controller.dispose();
    if (widget.historyRepository == null) historyRepository.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    final error = _errorMessage;
    return PopScope(
      canPop: error != null,
      child: Scaffold(
        appBar: AppBar(
            title: const Text('AI screening'),
            automaticallyImplyLeading: error != null),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(AppSpace.section),
            children: [
              if (error != null)
                _AnalysisErrorView(
                  message: error,
                  onRetry: _analyze,
                  onUpdateServer: _updateServerUrl,
                  onChooseAnother: () => Navigator.pop(context),
                )
              else ...[
                const SizedBox(height: AppSpace.large),
                const Center(child: _ScanningArtwork()),
                const SizedBox(height: AppSpace.section),
                Semantics(
                  liveRegion: true,
                  child: Text(
                      _saving
                          ? 'Saving to your private History'
                          : 'Reviewing your oral photo',
                      textAlign: TextAlign.center,
                      style: type.headlineMedium),
                ),
                const SizedBox(height: AppSpace.small),
                Text(
                    _saving
                        ? 'Your review is complete. We’re saving the photo and result to your account.'
                        : 'The screening service is analyzing your photo. This usually takes a moment.',
                    textAlign: TextAlign.center,
                    style: type.bodyMedium
                        ?.copyWith(color: AppColors.secondaryText)),
                const SizedBox(height: AppSpace.section),
                const Center(
                  child: SizedBox(
                      width: 144,
                      child: LinearProgressIndicator(
                          minHeight: 4,
                          semanticsLabel: 'Screening in progress')),
                ),
                const SizedBox(height: AppSpace.large),
                Text('AI-assisted screening is not a medical diagnosis.',
                    textAlign: TextAlign.center, style: type.bodySmall),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _ScanningArtwork extends StatelessWidget {
  const _ScanningArtwork();

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: 208,
        child: Stack(
          alignment: Alignment.center,
          children: [
            const Positioned.fill(
                child: DecoratedBox(
                    decoration: BoxDecoration(
              gradient: RadialGradient(
                colors: [
                  Color(0xFFCCDDF8),
                  Color(0xFFE5ECF9),
                  Color(0x00F8F9FC)
                ],
                stops: [.18, .66, 1],
              ),
            ))),
            Container(
              width: 154,
              height: 154,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFFFAFCFF), Color(0xFFB5C9E9)],
                ),
                border: Border.all(color: Colors.white.withValues(alpha: .85)),
              ),
              child: const Center(
                  child: ArtworkStage(
                      asset: AppArtwork.screening, size: 112, reveal: true)),
            ),
          ],
        ),
      );
}

class _AnalysisErrorView extends StatelessWidget {
  const _AnalysisErrorView({
    required this.message,
    required this.onRetry,
    required this.onUpdateServer,
    required this.onChooseAnother,
  });

  final String message;
  final VoidCallback onRetry;
  final VoidCallback onUpdateServer;
  final VoidCallback onChooseAnother;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          const SizedBox(height: AppSpace.section),
          Container(
            width: 92,
            height: 92,
            decoration: const BoxDecoration(
              color: AppColors.warningSoft,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.cloud_off_outlined,
              color: AppColors.warning,
              size: 42,
            ),
          ),
          const SizedBox(height: 24),
          Text(
            'Analysis could not be completed',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 10),
          Text(
            message,
            textAlign: TextAlign.center,
            style: Theme.of(context)
                .textTheme
                .bodyLarge
                ?.copyWith(color: AppColors.secondaryText),
          ),
          const SizedBox(height: AppSpace.large),
          PrimaryButton(
            label: 'Try Again',
            onPressed: onRetry,
            icon: Icons.refresh_rounded,
          ),
          const SizedBox(height: 10),
          SecondaryButton(
            label: 'Update Server URL',
            onPressed: onUpdateServer,
            icon: Icons.cloud_sync_outlined,
          ),
          const SizedBox(height: 10),
          SecondaryButton(
            label: 'Choose Another Photo',
            onPressed: onChooseAnother,
            icon: Icons.photo_library_outlined,
          ),
        ],
      );
}
