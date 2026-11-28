import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_artwork.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../models/screening_result.dart';
import '../../../services/screening_history_service.dart';
import '../../../services/screening_history_updates.dart';
import '../../../services/review_request_service.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/illustrated_panel.dart';
import '../../widgets/common/paper_surface.dart';
import '../messages/case_chat_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, this.historyRepository});
  final ScreeningHistoryRepository? historyRepository;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late final ScreeningHistoryRepository repository =
      widget.historyRepository ?? ScreeningHistoryApiRepository();
  late Future<List<ScreeningResult>> history =
      _forScrollSection(repository.list());
  final ReviewRequestService reviewService = ReviewRequestService();
  late Future<List<ReviewRequestStatus>> reviews =
      _forScrollSection(reviewService.list());

  Future<T> _forScrollSection<T>(Future<T> request) {
    // A section below the fold may mount after its request has already failed.
    // Handle that timing while retaining the error for its FutureBuilder.
    request.then<void>((_) {}, onError: (Object _) {});
    return request;
  }

  @override
  void initState() {
    super.initState();
    ScreeningHistoryUpdates.instance.addListener(_refreshHistory);
  }

  void _refreshHistory() {
    if (mounted) setState(() => history = _forScrollSection(repository.list()));
  }

  Future<void> _refresh() async {
    setState(() {
      history = _forScrollSection(repository.list());
      reviews = _forScrollSection(reviewService.list());
    });
    // Each section presents its own failure and retry state.
    await Future.wait([history, reviews])
        .then<void>((_) {}, onError: (Object _) {});
  }

  @override
  void dispose() {
    ScreeningHistoryUpdates.instance.removeListener(_refreshHistory);
    if (widget.historyRepository == null) repository.close();
    reviewService.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PaperSurface(
      child: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 620),
            child: RefreshIndicator(
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                children: [
                  const _HomeHeader(),
                  const SizedBox(height: 18),
                  _ScreeningHero(
                    onTap: () =>
                        Navigator.pushNamed(context, AppRoutes.preparation),
                  ),
                  const SizedBox(height: 22),
                  const SectionHeader(title: 'Explore care'),
                  const SizedBox(height: 10),
                  const _CareShortcuts(),
                  const SizedBox(height: 22),
                  SectionHeader(
                    title: 'Recent screening',
                    action: 'View all',
                    onTap: () =>
                        Navigator.pushNamed(context, AppRoutes.history),
                  ),
                  const SizedBox(height: 12),
                  FutureBuilder<List<ScreeningResult>>(
                    future: history,
                    builder: (context, snapshot) {
                      if (snapshot.connectionState != ConnectionState.done) {
                        return const SizedBox(
                          height: 90,
                          child: Center(child: CircularProgressIndicator()),
                        );
                      }
                      if (snapshot.hasError) {
                        return const _HomeMessage(
                          'Recent screening is unavailable. Open History to try again.',
                        );
                      }
                      final results =
                          snapshot.data ?? const <ScreeningResult>[];
                      if (results.isEmpty) {
                        return const _NoRecentScreening();
                      }
                      final recent = results.first;
                      return ScreeningCard(
                        result: recent,
                        onTap: () => Navigator.pushNamed(
                          context,
                          AppRoutes.historyDetail,
                          arguments: recent,
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 12),
                  FutureBuilder<List<ReviewRequestStatus>>(
                    future: reviews,
                    builder: (context, snapshot) {
                      if (snapshot.connectionState != ConnectionState.done) {
                        return const SizedBox(
                            height: 48,
                            child: Center(child: CircularProgressIndicator()));
                      }
                      if (snapshot.hasError) {
                        return const _HomeMessage(
                            'Doctor review status is unavailable.');
                      }
                      final requests = snapshot.data!;
                      final pending = requests
                          .where((item) =>
                              item.status != 'reviewed' &&
                              item.status != 'closed')
                          .length;
                      final completed = requests
                          .where((item) =>
                              item.status == 'reviewed' ||
                              item.status == 'closed')
                          .length;
                      return Semantics(
                        label:
                            '$pending pending Doctor reviews, $completed completed Doctor reviews',
                        child: Card(
                          child: ListTile(
                            leading: const Icon(Icons.rate_review_outlined,
                                color: AppColors.accent),
                            title: const Text('Doctor reviews'),
                            subtitle:
                                Text('$pending pending · $completed completed'),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: () =>
                                Navigator.pushNamed(context, AppRoutes.history),
                          ),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 14),
                  const _HealthNote(),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _HomeMessage extends StatelessWidget {
  const _HomeMessage(this.message);
  final String message;

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(message),
        ),
      );
}

class _NoRecentScreening extends StatelessWidget {
  const _NoRecentScreening();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.divider),
        ),
        child: const Text(
          'No saved screenings yet. Save a result to see it here.',
          style: TextStyle(color: AppColors.secondaryText),
        ),
      );
}

class _HomeHeader extends StatelessWidget {
  const _HomeHeader();

  @override
  Widget build(BuildContext context) {
    final name = context.findAncestorWidgetOfExactType<ClerkAuth>() == null
        ? null
        : ClerkAuth.userOf(context)?.name.trim();
    final greeting = name == null || name.isEmpty
        ? 'Welcome to Oralyn'
        : 'Welcome, ${name.split(RegExp(r'\s+')).first}';
    final type = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const OralynLogo(size: 38),
            const SizedBox(width: 9),
            Expanded(child: Text('Oralyn', style: type.titleLarge)),
            IconButton(
              tooltip: 'Case messages',
              style: IconButton.styleFrom(
                backgroundColor: AppColors.surfaceMuted,
                foregroundColor: AppColors.ink,
                minimumSize: const Size(48, 48),
              ),
              onPressed: () =>
                  Navigator.of(context).push(MaterialPageRoute<void>(
                builder: (_) => const CaseConversationsScreen(isDoctor: false),
              )),
              icon: const Icon(Icons.chat_bubble_outline_rounded, size: 21),
            ),
          ],
        ),
        const SizedBox(height: 19),
        Text(greeting, style: type.bodySmall),
        const SizedBox(height: 4),
        Semantics(
          header: true,
          child: Text('How can we help today?', style: type.displaySmall),
        ),
      ],
    );
  }
}

class _ScreeningHero extends StatelessWidget {
  const _ScreeningHero({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return IllustratedPanel(
      asset: AppArtwork.screening,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Oral screening', style: type.headlineSmall),
          const SizedBox(height: 6),
          Text(
            'Take a photo to get guidance on next steps.',
            style: type.bodyMedium?.copyWith(color: AppColors.secondaryText),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: onTap,
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 48),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              textStyle: type.labelLarge?.copyWith(
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            icon: const Icon(Icons.camera_alt_outlined, size: 16),
            label: const Text('Start screening'),
          ),
        ],
      ),
    );
  }
}

class _CareShortcuts extends StatelessWidget {
  const _CareShortcuts();

  static const _shortcuts = [
    ('Oral health', 'Care guides', AppArtwork.habits, AppRoutes.education),
    ('Find care', 'Verified doctors', AppArtwork.care, AppRoutes.doctorSearch),
  ];

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          final twoColumns = constraints.maxWidth >= 300 &&
              MediaQuery.textScalerOf(context).scale(16) <= 20;
          final tileWidth = twoColumns
              ? (constraints.maxWidth - 12) / 2
              : constraints.maxWidth;
          return Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (final (title, caption, asset, route) in _shortcuts)
                SizedBox(
                  width: tileWidth,
                  child: _CareCard(
                    title: title,
                    caption: caption,
                    asset: asset,
                    onTap: () => Navigator.pushNamed(context, route),
                  ),
                ),
            ],
          );
        },
      );
}

class _CareCard extends StatelessWidget {
  const _CareCard({
    required this.title,
    required this.caption,
    required this.asset,
    required this.onTap,
  });

  final String title;
  final String caption;
  final String asset;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        splashFactory:
            AppMotion.enabledOf(context) ? null : NoSplash.splashFactory,
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Ink(
                height: 102,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: AppColors.surfaceMuted,
                  borderRadius: BorderRadius.circular(15),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(4),
                  child: Image.asset(asset,
                      fit: BoxFit.contain, excludeFromSemantics: true),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 8, 1, 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: type.titleMedium),
                          const SizedBox(height: 2),
                          Text(caption, style: type.bodySmall),
                        ],
                      ),
                    ),
                    const ExcludeSemantics(
                      child: Icon(Icons.arrow_forward_rounded,
                          size: 17, color: AppColors.accent),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HealthNote extends StatelessWidget {
  const _HealthNote();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: AppColors.warningSoft,
          border: Border.all(color: const Color(0xFFE5D6C2)),
          borderRadius: BorderRadius.circular(19),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: const BoxDecoration(
                color: AppColors.surface,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.lightbulb_outline_rounded,
                color: AppColors.warning,
                size: 21,
              ),
            ),
            const SizedBox(width: 13),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Two-week rule',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'An oral sore lasting longer than two weeks should be reviewed by a dental professional.',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: AppColors.secondaryText,
                        ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
}
