import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../../controllers/history_controller.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../models/screening_result.dart';
import '../../../services/care_service.dart';
import '../../../services/screening_history_service.dart';
import '../../../services/screening_history_updates.dart';
import '../../../services/review_request_service.dart';
import '../../../services/case_message_service.dart';
import '../doctors/verified_doctor_screens.dart';
import '../messages/case_chat_screen.dart';
import '../../widgets/case_documents_panel.dart';
import '../../widgets/sandbox_checkout.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/paper_surface.dart';
import '../../widgets/common/screening_image_panel.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key, this.standalone = false, this.repository});
  final bool standalone;
  final ScreeningHistoryRepository? repository;

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  late final ScreeningHistoryRepository repository =
      widget.repository ?? ScreeningHistoryApiRepository();
  late final controller = HistoryController(repository);
  String filter = 'All';

  @override
  void initState() {
    super.initState();
    controller.addListener(_refresh);
    ScreeningHistoryUpdates.instance.addListener(_onScreeningSaved);
    controller.load();
  }

  void _onScreeningSaved() => controller.load();

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    controller.removeListener(_refresh);
    ScreeningHistoryUpdates.instance.removeListener(_onScreeningSaved);
    controller.dispose();
    if (widget.repository == null) repository.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final records = controller.filtered(filter).toList()
      ..sort((a, b) => b.date.compareTo(a.date));
    final content = PaperSurface(
        child: SafeArea(
      child: RefreshIndicator(
        onRefresh: controller.load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(22, widget.standalone ? 6 : 22, 22, 30),
          children: [
            if (!widget.standalone) ...[
              const CircleAvatar(
                radius: 26,
                backgroundColor: AppColors.illustrationWash,
                foregroundColor: AppColors.accent,
                child: Icon(Icons.history_rounded),
              ),
              const SizedBox(height: 12),
              Text('Screening history',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.displaySmall),
              const SizedBox(height: 8),
              Text('Review saved screening guidance and next steps.',
                  textAlign: TextAlign.center,
                  style: Theme.of(context)
                      .textTheme
                      .bodyMedium
                      ?.copyWith(color: AppColors.secondaryText)),
              const SizedBox(height: 21),
            ],
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: ['All', 'Low concern', 'Review recommended']
                  .map(
                    (value) => ChoiceChip(
                      label: Text(value),
                      selected: filter == value,
                      onSelected: (_) => setState(() => filter = value),
                      showCheckmark: false,
                      selectedColor: AppColors.illustrationWash,
                      backgroundColor: AppColors.surface,
                      labelStyle: TextStyle(
                          color: filter == value
                              ? AppColors.accent
                              : AppColors.secondaryText),
                      side: const BorderSide(color: AppColors.divider),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  )
                  .toList(),
            ),
            const SizedBox(height: 18),
            if (controller.loading)
              const ListSkeleton(label: 'Loading screenings')
            else if (controller.error != null)
              _HistoryMessage(
                icon: Icons.cloud_off_outlined,
                message: controller.error!,
                actionLabel: 'Try again',
                onAction: controller.load,
              )
            else if (records.isEmpty)
              _HistoryMessage(
                icon: Icons.history_rounded,
                message: filter == 'All'
                    ? 'No saved screenings yet.'
                    : 'No screenings match this filter.',
                actionLabel: filter == 'All' ? 'Start screening' : 'Show all',
                onAction: filter == 'All'
                    ? () => Navigator.pushNamed(context, AppRoutes.preparation)
                    : () => setState(() => filter = 'All'),
              )
            else
              ...records.map(
                (result) => Padding(
                  padding: const EdgeInsets.only(bottom: AppSpace.gap),
                  child: ScreeningCard(
                    result: result,
                    thumbnail:
                        result.imagePath == null || result.imagePath!.isEmpty
                            ? null
                            : _HistoryThumbnail(
                                key: ValueKey(result.imagePath),
                                repository: repository,
                                path: result.imagePath!),
                    onTap: () async {
                      final deleted = await Navigator.pushNamed(
                        context,
                        AppRoutes.historyDetail,
                        arguments: result,
                      );
                      if (deleted == true) controller.load();
                    },
                  ),
                ),
              ),
          ],
        ),
      ),
    ));
    if (!widget.standalone) return content;
    return Scaffold(
      appBar: AppBar(title: const Text('Screening History')),
      body: content,
    );
  }
}

class HistoryDetailScreen extends StatefulWidget {
  const HistoryDetailScreen({
    super.key,
    required this.result,
    this.repository,
  });
  final ScreeningResult result;
  final ScreeningHistoryRepository? repository;

  @override
  State<HistoryDetailScreen> createState() => _HistoryDetailScreenState();
}

class _HistoryDetailScreenState extends State<HistoryDetailScreen> {
  bool explanation = false;
  bool deleting = false;
  bool requestingReview = false;
  ReviewRequestStatus? reviewRequest;
  Map<String, dynamic>? doctorFeedback;
  String? reviewError;
  String? preferredDoctorName;
  CaseConversation? conversation;
  final reviewService = ReviewRequestService();
  final careService = CareService();
  final messageService = CaseMessageService();
  late final ScreeningHistoryRepository repository =
      widget.repository ?? ScreeningHistoryApiRepository();
  late final Future<Uint8List?> image = _load(widget.result.imagePath);
  late final Future<Uint8List?> gradCam = _load(widget.result.gradCamAssetPath);

  @override
  void initState() {
    super.initState();
    _loadReviewStatus();
  }

  Future<void> _loadReviewStatus() async {
    try {
      final requests = await reviewService.list();
      if (!mounted) return;
      for (final item in requests) {
        if (item.screeningId == widget.result.id) {
          setState(() {
            reviewRequest = item;
            preferredDoctorName = item.preferredDoctorName;
          });
          break;
        }
      }
      final feedback = await reviewService.feedback();
      if (!mounted) return;
      for (final item in feedback) {
        if (item['screening_id'] == widget.result.id) {
          setState(() => doctorFeedback = item);
          break;
        }
      }
      try {
        final conversations = await messageService.conversations();
        if (!mounted) return;
        for (final item in conversations) {
          if (item.screeningId == widget.result.id) {
            setState(() => conversation = item);
            break;
          }
        }
      } on CaseMessageException {
        // Review status remains available while messaging is offline.
      }
    } catch (_) {
      if (mounted)
        setState(() => reviewError = 'Review status is unavailable.');
    }
  }

  Future<void> _requestReview() async {
    Map<String, dynamic>? doctor;
    if (reviewRequest?.status == 'pending_assignment' &&
        reviewRequest?.preferredDoctorDirectoryId != null) {
      doctor = {
        'directory_id': reviewRequest!.preferredDoctorDirectoryId,
        'display_name': preferredDoctorName ?? 'Selected Doctor',
      };
    } else {
      doctor = await Navigator.push<Map<String, dynamic>>(
        context,
        MaterialPageRoute(
          builder: (_) => Scaffold(
            appBar: AppBar(title: const Text('Choose a Doctor')),
            body: const VerifiedDoctorDirectory(selecting: true),
          ),
        ),
      );
    }
    if (doctor == null || !mounted) return;
    final directoryId = doctor['directory_id'] as String?;
    if (directoryId == null) return;
    final doctorName = doctor['display_name'] as String? ?? 'Selected Doctor';
    final consented = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Assign this Doctor?'),
        content: Text(
          'Once assigned, $doctorName can access this saved oral image, AI screening result and visual explanation. You can then message the Doctor about this case.',
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Consent and assign')),
        ],
      ),
    );
    if (consented != true || !mounted) return;
    setState(() => requestingReview = true);
    try {
      final result = await reviewService.request(widget.result.id,
          preferredDoctorDirectoryId: directoryId);
      if (mounted)
        setState(() {
          reviewRequest = result;
          preferredDoctorName = doctorName;
          reviewError = null;
        });
      await _loadReviewStatus();
    } on ReviewRequestException catch (error) {
      if (!mounted) return;
      if (error.statusCode == 402) {
        await _openConsultationCheckout(directoryId);
      } else {
        setState(() => reviewError = error.message);
      }
    } catch (_) {
      if (mounted)
        setState(() => reviewError = 'Review request failed. Try again.');
    } finally {
      if (mounted) setState(() => requestingReview = false);
    }
  }

  Future<void> _openConsultationCheckout(String directoryId) async {
    try {
      final amount =
          await careService.consultationQuote(widget.result.id, directoryId);
      if (!mounted) return;
      final opened = await openSandboxCheckout(
        context,
        careService,
        targetId: widget.result.id,
        doctorDirectoryId: directoryId,
        amountMinor: amount,
      );
      if (mounted && opened) {
        setState(() => reviewError = null);
        await _loadReviewStatus();
      }
    } on CareException catch (failure) {
      if (mounted) setState(() => reviewError = failure.message);
    } catch (_) {
      if (mounted)
        setState(() => reviewError = 'Unable to open sandbox checkout.');
    }
  }

  Future<Uint8List?> _load(String? path) async {
    if (path == null) return null;
    return repository.loadAsset(path);
  }

  @override
  void dispose() {
    reviewService.close();
    careService.close();
    messageService.close();
    if (widget.repository == null) repository.close();
    super.dispose();
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete saved screening?'),
        content: const Text(
          'The saved result, original image, and visual explanation will be removed.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => deleting = true);
    try {
      await repository.delete(widget.result.id);
      if (mounted) Navigator.pop(context, true);
    } on ScreeningHistoryException catch (error) {
      if (mounted) {
        setState(() => deleting = false);
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final result = widget.result;
    final date =
        '${result.date.day}/${result.date.month}/${result.date.year} at ${result.date.hour.toString().padLeft(2, '0')}:${result.date.minute.toString().padLeft(2, '0')}';
    return Scaffold(
      appBar: AppBar(title: const Text('Saved Screening')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(22, 6, 22, 32),
        children: [
          Wrap(
            spacing: AppSpace.gap,
            runSpacing: AppSpace.small,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusBadge(risk: result.risk),
              Text(date, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
          const SizedBox(height: 18),
          Text(
            result.status,
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 8),
          Text(
            result.summary,
            style: Theme.of(context)
                .textTheme
                .bodyLarge
                ?.copyWith(color: AppColors.secondaryText),
          ),
          const SizedBox(height: 24),
          ClassificationBadge(category: result.category),
          const SizedBox(height: AppSpace.small),
          _SavedData(
            label: 'Model score',
            value: '${(result.confidence * 100).round()}%',
          ),
          _SavedData(label: 'Recommendation', value: result.recommendation),
          const SizedBox(height: AppSpace.medium),
          const SectionHeader(title: 'Original oral photo'),
          const SizedBox(height: AppSpace.small),
          _PrivateImage(
              future: image, height: 220, label: 'Original oral photo'),
          const SizedBox(height: AppSpace.section),
          Card(
            child: ListTile(
              onTap: () => setState(() => explanation = !explanation),
              leading: const Icon(Icons.layers_outlined,
                  color: AppColors.primaryDark),
              title: const Text('Visual explanation'),
              trailing:
                  Icon(explanation ? Icons.expand_less : Icons.expand_more),
            ),
          ),
          const SizedBox(height: 12),
          AnimatedCrossFade(
            duration: AppMotion.durationOf(context, AppMotion.transition),
            crossFadeState: explanation
                ? CrossFadeState.showSecond
                : CrossFadeState.showFirst,
            firstChild: const SizedBox.shrink(),
            secondChild: widget.result.gradCamAssetPath == null
                ? const Text('No AI heatmap was saved for this screening.')
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _PrivateImage(
                          future: gradCam,
                          height: 220,
                          label: 'AI attention overlay'),
                      const SizedBox(height: AppSpace.small),
                      const Text(
                          'The heatmap highlights image regions that influenced the model’s prediction.'),
                    ],
                  ),
          ),
          const SizedBox(height: 24),
          if (reviewRequest != null)
            _SavedData(
                label: 'Doctor review',
                value: switch (reviewRequest!.status) {
                  'pending_assignment' => 'Waiting for assignment',
                  'assigned' => 'Assigned to Doctor',
                  'in_review' => 'In review',
                  'reviewed' => 'Reviewed',
                  final status => status,
                }),
          if (reviewRequest == null ||
              reviewRequest!.status == 'pending_assignment')
            OutlinedButton.icon(
              onPressed: requestingReview ? null : _requestReview,
              icon: const Icon(Icons.rate_review_outlined),
              label: Text(requestingReview
                  ? 'Assigning Doctor…'
                  : 'Assign a verified Doctor'),
            ),
          if (reviewRequest != null && preferredDoctorName != null)
            _SavedData(label: 'Selected Doctor', value: preferredDoctorName!),
          if (reviewError != null)
            Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(reviewError!,
                    style: const TextStyle(color: Colors.red))),
          const SizedBox(height: 12),
          if (result.risk != RiskLevel.lowConcern)
            PrimaryButton(
              label: 'Find verified Doctors',
              onPressed: () => Navigator.pushNamed(
                context,
                AppRoutes.doctorSearch,
              ),
              icon: Icons.medical_services_outlined,
            ),
          if (doctorFeedback != null) ...[
            const SizedBox(height: 20),
            Text('Doctor feedback',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            _SavedData(
                label: 'Doctor',
                value: doctorFeedback!['doctor_name'] as String? ?? ''),
            _SavedData(
                label: 'Specialization',
                value: doctorFeedback!['specialization'] as String? ?? ''),
            _SavedData(
                label: 'Observations',
                value: doctorFeedback!['observations'] as String? ?? ''),
            _SavedData(
                label: 'Recommendations',
                value: doctorFeedback!['recommendations'] as String? ?? ''),
            _SavedData(
                label: 'Follow up',
                value: doctorFeedback!['follow_up'] as String? ?? ''),
          ],
          CaseDocumentsPanel(screeningId: widget.result.id),
          const SizedBox(height: 20),
          Card(
              child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Private case messages',
                    style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Text(conversation == null
                    ? 'Assign this screening to a verified Doctor to open a private conversation.'
                    : conversation!.isActive
                        ? 'Only you and the assigned verified Doctor can exchange case messages. This is not an emergency service.'
                        : 'This assignment is closed. You can read your earlier messages.'),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: conversation == null
                      ? null
                      : () => Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => CaseThreadScreen(
                                conversation: conversation!,
                                isDoctor: false,
                              ),
                            ),
                          ),
                  icon: const Icon(Icons.chat_bubble_outline),
                  label: const Text('Open messages'),
                ),
              ],
            ),
          )),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: deleting ? null : _delete,
            icon: deleting
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.delete_outline_rounded),
            label: Text(deleting ? 'Deleting…' : 'Delete saved screening'),
          ),
          const SizedBox(height: 20),
          const Text(
            AppConstants.disclaimer,
            style: TextStyle(
              fontSize: 12.5,
              color: AppColors.secondaryText,
              height: 1.45,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _SavedData extends StatelessWidget {
  const _SavedData({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 110,
              child: Text(label, style: Theme.of(context).textTheme.bodySmall),
            ),
            Expanded(
              child: Text(
                value,
                style: const TextStyle(fontWeight: FontWeight.w500),
              ),
            ),
          ],
        ),
      );
}

class _HistoryThumbnail extends StatefulWidget {
  const _HistoryThumbnail({
    super.key,
    required this.path,
    required this.repository,
  });

  final String path;
  final ScreeningHistoryRepository repository;

  @override
  State<_HistoryThumbnail> createState() => _HistoryThumbnailState();
}

class _HistoryThumbnailState extends State<_HistoryThumbnail> {
  late final _photo = widget.repository.loadAsset(widget.path);

  static const _fallback = ColoredBox(
    color: AppColors.illustrationWash,
    child:
        Icon(Icons.center_focus_strong_rounded, color: AppColors.primaryDark),
  );

  @override
  Widget build(BuildContext context) => FutureBuilder<Uint8List>(
        future: _photo,
        builder: (context, snapshot) {
          final data = snapshot.data;
          return data == null
              ? _fallback
              : Image.memory(data,
                  cacheWidth: 180,
                  fit: BoxFit.cover,
                  semanticLabel: 'Saved oral photo thumbnail',
                  errorBuilder: (_, __, ___) => _fallback);
        },
      );
}

class _PrivateImage extends StatelessWidget {
  const _PrivateImage(
      {required this.future, required this.height, required this.label});
  final Future<Uint8List?> future;
  final double height;
  final String label;

  @override
  Widget build(BuildContext context) => FutureBuilder<Uint8List?>(
        future: future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return SizedBox(
              height: height,
              child: const Center(child: CircularProgressIndicator()),
            );
          }
          if (snapshot.hasData && snapshot.data != null) {
            final data = snapshot.data!;
            return ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.card),
              child: Material(
                color: AppColors.illustrationWash,
                child: InkWell(
                  onTap: () => showScreeningImage(context, data, label),
                  child: Stack(
                    alignment: AlignmentDirectional.topEnd,
                    children: [
                      Image.memory(data,
                          height: height,
                          width: double.infinity,
                          fit: BoxFit.contain,
                          semanticLabel: label,
                          errorBuilder: (_, __, ___) => AppImagePlaceholder(
                              height: height,
                              label: 'Private image unavailable')),
                      const Padding(
                        padding: EdgeInsets.all(AppSpace.small),
                        child: CircleAvatar(
                            backgroundColor: AppColors.surface,
                            foregroundColor: AppColors.primaryDark,
                            child: Icon(Icons.open_in_full_rounded, size: 18)),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }
          return AppImagePlaceholder(
            height: height,
            label: 'Private image unavailable',
          );
        },
      );
}

class _HistoryMessage extends StatelessWidget {
  const _HistoryMessage({
    required this.icon,
    required this.message,
    this.actionLabel,
    this.onAction,
  });
  final IconData icon;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 48),
        child: Column(
          children: [
            Icon(icon, size: 34, color: AppColors.secondaryText),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center),
            if (onAction != null) ...[
              const SizedBox(height: 10),
              TextButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      );
}
