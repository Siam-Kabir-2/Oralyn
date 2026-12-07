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
import '../../widgets/common/page_layout.dart';
import '../../widgets/common/screening_image_panel.dart';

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
    (Icons.cleaning_services_outlined, 'Wipe the camera lens'),
    (Icons.wb_sunny_outlined, 'Use bright, even light'),
    (Icons.pan_tool_alt_outlined, 'Hold the phone steady'),
    (Icons.center_focus_strong_outlined, 'Move closer to center the area'),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Prepare for screening')),
        body: PageList(maxWidth: 540, children: [
          const _ScreeningStage(
            title: 'Take a clear oral photo',
            asset: AppArtwork.camera,
            artSize: 128,
          ),
          const SizedBox(height: AppSpace.medium),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.medium),
              child: Column(children: [
                for (final (icon, label) in _instructions)
                  Padding(
                    padding:
                        const EdgeInsets.symmetric(vertical: AppSpace.micro),
                    child: Row(children: [
                      Icon(icon, color: AppColors.primaryDark, size: 20),
                      const SizedBox(width: AppSpace.gap),
                      Expanded(child: Text(label)),
                    ]),
                  ),
              ]),
            ),
          ),
          const SizedBox(height: AppSpace.small),
          Card(
            child: SwitchListTile.adaptive(
              value: saveToHistory,
              onChanged: (value) => setState(() => saveToHistory = value),
              title: const Text('Save screening automatically'),
              subtitle:
                  const Text('Keep the photo and result in private History.'),
            ),
          ),
          const SizedBox(height: AppSpace.small),
          const _ScreeningNote(
            icon: Icons.lock_outline_rounded,
            text: 'Your photo is sent to the screening service for analysis.',
          ),
        ]),
        bottomNavigationBar: _ScreeningActions(children: [
          PrimaryButton(
            label: 'Open Camera',
            icon: Icons.camera_alt_outlined,
            onPressed: () => Navigator.pushNamed(context, AppRoutes.capture,
                arguments: saveToHistory),
          ),
        ]),
      );
}

class _ScreeningStage extends StatelessWidget {
  const _ScreeningStage({
    required this.title,
    required this.asset,
    required this.artSize,
    this.progressLabel,
  });

  final String title;
  final String asset;
  final double artSize;
  final String? progressLabel;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: AppColors.lightGradient,
        borderRadius: BorderRadius.circular(AppRadius.feature),
        border: Border.all(color: AppColors.surfaceOutline),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
            AppSpace.medium, AppSpace.gap, AppSpace.medium, AppSpace.medium),
        child: Column(children: [
          ArtworkStage(
              asset: asset, size: artSize, reveal: progressLabel != null),
          const SizedBox(height: AppSpace.small),
          Semantics(
            header: true,
            liveRegion: progressLabel != null,
            child: Text(title,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineSmall),
          ),
          if (progressLabel case final String label) ...[
            const SizedBox(height: AppSpace.medium),
            SizedBox(
              width: 136,
              child: LinearProgressIndicator(
                minHeight: 4,
                borderRadius: BorderRadius.circular(AppRadius.control),
                semanticsLabel: label,
              ),
            ),
          ],
        ]),
      ),
    );
  }
}

class _ScreeningActions extends StatelessWidget {
  const _ScreeningActions({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
          color: AppColors.surface,
          border: Border(top: BorderSide(color: AppColors.divider)),
        ),
        child: SafeArea(
          top: false,
          minimum: const EdgeInsets.fromLTRB(
              AppSpace.page, AppSpace.small, AppSpace.page, AppSpace.gap),
          child: Align(
            alignment: Alignment.topCenter,
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 500),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: AppSpace.small,
                children: children,
              ),
            ),
          ),
        ),
      );
}

class _ScreeningStagePage extends StatelessWidget {
  const _ScreeningStagePage({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: LayoutBuilder(builder: (context, constraints) {
          const padding = EdgeInsets.all(AppSpace.page);
          return SingleChildScrollView(
            padding: padding,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: max(0.0, constraints.maxHeight - padding.vertical),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 500),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: children,
                  ),
                ),
              ),
            ),
          );
        }),
      );
}

class _ScreeningNote extends StatelessWidget {
  const _ScreeningNote({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppColors.primaryDark, size: 18),
          const SizedBox(width: AppSpace.small),
          Expanded(
              child: Text(text, style: Theme.of(context).textTheme.bodyMedium)),
        ],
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
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Add a photo')),
        body: _ScreeningStagePage(children: [
          _ScreeningStage(
            title:
                _opening ? 'Opening photo source…' : 'Keep the area in focus',
            asset: AppArtwork.camera,
            artSize: 144,
            progressLabel: _opening ? 'Opening photo source' : null,
          ),
          if (_message case final String message) ...[
            const SizedBox(height: AppSpace.medium),
            Semantics(
              liveRegion: true,
              child: _ScreeningNote(
                  icon: Icons.info_outline_rounded, text: message),
            ),
          ],
        ]),
        bottomNavigationBar: _ScreeningActions(children: [
          PrimaryButton(
            label: 'Take photo',
            icon: Icons.camera_alt_outlined,
            onPressed: _opening ? null : () => _pick(ImageSource.camera),
          ),
          SecondaryButton(
            label: 'Choose from gallery',
            icon: Icons.photo_library_outlined,
            onPressed: _opening ? null : () => _pick(ImageSource.gallery),
          ),
        ]),
      );
}

class ImagePreviewScreen extends StatelessWidget {
  const ImagePreviewScreen({super.key, this.photo});
  final ScreeningPhoto? photo;

  @override
  Widget build(BuildContext context) {
    final selected = photo;
    return Scaffold(
      appBar: AppBar(title: const Text('Review photo')),
      body: _ScreeningStagePage(children: [
        if (selected == null)
          const PageStateCard(
            icon: Icons.photo_outlined,
            title: 'No photo selected',
          )
        else ...[
          ScreeningPhotoFrame(
            bytes: selected.bytes,
            label: 'Selected oral screening photo',
            expandable: true,
          ),
          const SizedBox(height: AppSpace.medium),
          const _ScreeningNote(
            icon: Icons.center_focus_strong_outlined,
            text: 'Make sure the area is sharp and fully visible.',
          ),
        ],
      ]),
      bottomNavigationBar: _ScreeningActions(children: [
        PrimaryButton(
          label: 'Use photo',
          icon: Icons.check_rounded,
          onPressed: selected == null
              ? null
              : () => Navigator.pushNamed(context, AppRoutes.quality,
                  arguments: selected),
        ),
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Choose another photo'),
        ),
      ]),
    );
  }
}

class QualityCheckScreen extends StatelessWidget {
  const QualityCheckScreen({super.key, this.photo});
  final ScreeningPhoto? photo;

  @override
  Widget build(BuildContext context) {
    final selected = photo;
    final warning = selected?.qualityWarning ?? false;
    return Scaffold(
      appBar: AppBar(title: const Text('Photo check')),
      body: _ScreeningStagePage(children: [
        if (selected == null)
          const PageStateCard(
            icon: Icons.photo_outlined,
            title: 'No photo selected',
          )
        else ...[
          Card(
            color: warning ? AppColors.warningSoft : AppColors.tintedSurface,
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.medium),
              child: PageIntro(
                compact: true,
                icon:
                    warning ? Icons.info_outline_rounded : Icons.check_rounded,
                title: warning ? 'A clearer photo may help' : 'Ready to screen',
                description: warning
                    ? 'This small file may show less detail. You can still continue.'
                    : 'The photo will be sent for AI-assisted screening.',
              ),
            ),
          ),
          const SizedBox(height: AppSpace.medium),
          ScreeningPhotoFrame(
            bytes: selected.bytes,
            label: 'Oral photo ready for screening',
            expandable: true,
          ),
        ],
      ]),
      bottomNavigationBar: _ScreeningActions(children: [
        if (selected != null)
          PrimaryButton(
            label: 'Start Screening',
            icon: Icons.center_focus_strong_rounded,
            onPressed: () => Navigator.pushNamed(context, AppRoutes.analysis,
                arguments: selected),
          ),
        TextButton(
          onPressed: () => Navigator.popUntil(
            context,
            (route) =>
                route.isFirst || route.settings.name == AppRoutes.capture,
          ),
          child: const Text('Choose another photo'),
        ),
      ]),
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
    // Read the signed-in account after the route has joined the widget tree.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _analyze();
    });
  }

  String? _currentOwnerId() {
    final provider = widget.ownerIdProvider;
    return provider == null
        ? ClerkAuth.of(context, listen: false).user?.id
        : provider(context);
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
    setState(() {
      _submitting = true;
      _errorMessage = null;
      _saving = false;
    });
    try {
      final ownerId = _currentOwnerId();
      final result = await controller.analyze(photo);
      if (!mounted || attempt != _attempt) return;
      String? savedScreeningId;
      ScreeningResult? savedRecord;
      String? saveError;
      if (photo.saveToHistory) {
        setState(() => _saving = true);
        final currentOwner = _currentOwnerId();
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
    final error = _errorMessage;
    return PopScope(
      canPop: error != null,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('AI screening'),
          automaticallyImplyLeading: error != null,
        ),
        body: _ScreeningStagePage(children: [
          if (error != null)
            Semantics(
              liveRegion: true,
              child: PageStateCard(
                icon: Icons.cloud_off_outlined,
                title: 'Analysis could not finish',
                description: error,
              ),
            )
          else ...[
            _ScreeningStage(
              title: _saving
                  ? 'Saving to private History'
                  : 'Analyzing your photo',
              asset: AppArtwork.screening,
              artSize: 138,
              progressLabel:
                  _saving ? 'Saving screening' : 'Screening in progress',
            ),
            const SizedBox(height: AppSpace.medium),
            const _ScreeningNote(
              icon: Icons.info_outline_rounded,
              text: 'AI-assisted screening is not a medical diagnosis.',
            ),
          ],
        ]),
        bottomNavigationBar: error == null
            ? null
            : _ScreeningActions(children: [
                PrimaryButton(
                  label: 'Try again',
                  onPressed: _analyze,
                  icon: Icons.refresh_rounded,
                ),
                OverflowBar(
                  alignment: MainAxisAlignment.center,
                  overflowAlignment: OverflowBarAlignment.center,
                  children: [
                    TextButton(
                      onPressed: _updateServerUrl,
                      child: const Text('Update server URL'),
                    ),
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Choose another photo'),
                    ),
                  ],
                ),
              ]),
      ),
    );
  }
}
