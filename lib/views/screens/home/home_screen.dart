import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_artwork.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../models/screening_result.dart';
import '../../../services/screening_history_service.dart';
import '../../../services/screening_history_updates.dart';
import '../../../services/review_request_service.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/artwork_stage.dart';
import '../../widgets/common/paper_surface.dart';
import '../messages/patient_notifications_screen.dart';
import '../profile/profile_screens.dart';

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

  Future<ScreeningResult?> _findScreening(String id) async {
    try {
      return (await history).where((result) => result.id == id).firstOrNull;
    } catch (_) {
      return null;
    }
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
                padding: const EdgeInsets.fromLTRB(
                    AppSpace.page, AppSpace.gap, AppSpace.page, AppSpace.large),
                children: [
                  _HomeHeader(findScreening: _findScreening),
                  const SizedBox(height: AppSpace.section),
                  _ScreeningHero(
                    onTap: () =>
                        Navigator.pushNamed(context, AppRoutes.preparation),
                  ),
                  const SizedBox(height: AppSpace.section),
                  const SectionHeader(title: 'Explore oral care'),
                  const SizedBox(height: AppSpace.gap),
                  const _CareShortcuts(),
                  const SizedBox(height: AppSpace.medium),
                  SectionHeader(
                    title: 'Recent screening',
                    action: 'View all',
                    onTap: () =>
                        Navigator.pushNamed(context, AppRoutes.history),
                  ),
                  const SizedBox(height: AppSpace.micro),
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
                        return _ActivityMessage(
                          icon: Icons.history_rounded,
                          title: 'History unavailable',
                          description: 'Open History to try again.',
                          onTap: () =>
                              Navigator.pushNamed(context, AppRoutes.history),
                        );
                      }
                      final results =
                          snapshot.data ?? const <ScreeningResult>[];
                      if (results.isEmpty) {
                        return const _ActivityMessage(
                          icon: Icons.bookmark_border_rounded,
                          title: 'No saved screenings yet',
                          description:
                              'Saved screening results will appear here.',
                        );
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
                  const SizedBox(height: AppSpace.gap),
                  FutureBuilder<List<ReviewRequestStatus>>(
                    future: reviews,
                    builder: (context, snapshot) {
                      if (snapshot.connectionState != ConnectionState.done) {
                        return const SizedBox(
                            height: 48,
                            child: Center(child: CircularProgressIndicator()));
                      }
                      if (snapshot.hasError) {
                        return _ActivityMessage(
                          icon: Icons.rate_review_outlined,
                          title: 'Doctor reviews unavailable',
                          description: 'Tap to retry.',
                          onTap: () => setState(() => reviews =
                              _forScrollSection(reviewService.list())),
                        );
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
                        child: _ActivityMessage(
                          icon: Icons.rate_review_outlined,
                          title: 'Doctor reviews',
                          description:
                              '$pending pending · $completed completed',
                          onTap: () =>
                              Navigator.pushNamed(context, AppRoutes.history),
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

class _ActivityMessage extends StatelessWidget {
  const _ActivityMessage({
    required this.icon,
    required this.title,
    required this.description,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String description;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          splashFactory:
              AppMotion.enabledOf(context) ? null : NoSplash.splashFactory,
          child: Padding(
            padding: const EdgeInsets.all(AppSpace.gap),
            child: Row(
              children: [
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: AppColors.illustrationWash,
                    borderRadius: BorderRadius.circular(AppSpace.gap),
                  ),
                  child: SizedBox.square(
                    dimension: 40,
                    child: Icon(icon, size: 20, color: AppColors.accent),
                  ),
                ),
                const SizedBox(width: AppSpace.gap),
                Expanded(
                  child: _CardCopy(
                    title: title,
                    caption: description,
                    showChevron: onTap != null,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}

class _HomeHeader extends StatelessWidget {
  const _HomeHeader({required this.findScreening});

  final Future<ScreeningResult?> Function(String id) findScreening;

  @override
  Widget build(BuildContext context) {
    final user = context.findAncestorWidgetOfExactType<ClerkAuth>() == null
        ? null
        : ClerkAuth.userOf(context);
    final name = user?.name.trim();
    final greeting = name == null || name.isEmpty
        ? 'Welcome to Oralyn'
        : 'Welcome back, ${name.split(RegExp(r'\s+')).first}';
    final type = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const OralynLogo(size: 36),
            const SizedBox(width: 10),
            Expanded(child: Text('Oralyn', style: type.titleLarge)),
            PatientNotificationsButton(
              key: ValueKey(user?.id),
              accountId: user?.id,
              findScreening: findScreening,
            ),
            IconButton(
              tooltip: 'Open profile',
              onPressed: () => Navigator.of(context).push<void>(
                MaterialPageRoute(
                  builder: (_) => Scaffold(
                    appBar: AppBar(),
                    body: const ProfileScreen(),
                  ),
                ),
              ),
              icon: const Icon(Icons.account_circle_outlined),
              color: AppColors.primaryDark,
            ),
          ],
        ),
        const SizedBox(height: AppSpace.section),
        Text(greeting, style: type.bodySmall),
        const SizedBox(height: AppSpace.small),
        Semantics(
          header: true,
          child: Text('How’s your mouth\nfeeling today?',
              style: type.displaySmall),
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
    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('Oral screening',
            style: type.titleLarge
                ?.copyWith(height: 1.2, fontWeight: FontWeight.w700)),
        const SizedBox(height: AppSpace.small),
        Text('Check a change inside your mouth.',
            style: type.bodyMedium?.copyWith(color: AppColors.primaryDark)),
        const SizedBox(height: AppSpace.gap),
        FilledButton.icon(
          onPressed: onTap,
          style: FilledButton.styleFrom(
            minimumSize: const Size(0, 48),
            padding: const EdgeInsets.symmetric(
                horizontal: AppSpace.gap, vertical: 10),
            textStyle: const TextStyle(
                fontFamily: AppTypography.family,
                fontSize: 13,
                fontWeight: FontWeight.w700),
          ),
          icon: const Icon(Icons.center_focus_strong_rounded, size: 18),
          label: const Text('Start screening'),
        ),
      ],
    );

    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: AppColors.lightGradient,
        borderRadius: BorderRadius.circular(AppRadius.feature),
        border: Border.all(color: AppColors.surfaceOutline),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 12, 16),
        child: LayoutBuilder(builder: (context, bounds) {
          final row = bounds.maxWidth >= 262 &&
              MediaQuery.textScalerOf(context).scale(16) <= 21;
          if (row) {
            return Row(children: [
              Expanded(flex: 11, child: copy),
              const Expanded(
                  flex: 9,
                  child: Padding(
                    padding: EdgeInsetsDirectional.only(start: AppSpace.small),
                    child: ArtworkStage(
                        asset: AppArtwork.screening, size: 134, reveal: true),
                  )),
            ]);
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: ArtworkStage(asset: AppArtwork.screening, size: 98)),
              copy,
            ],
          );
        }),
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
          final twoColumns = constraints.maxWidth >= 304 &&
              MediaQuery.textScalerOf(context).scale(16) <= 20;
          final cards = [
            for (final (title, caption, asset, route) in _shortcuts)
              _CareCard(
                title: title,
                caption: caption,
                asset: asset,
                horizontal: !twoColumns,
                onTap: () => Navigator.pushNamed(context, route),
              ),
          ];

          if (twoColumns) {
            return IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(child: cards.first),
                  const SizedBox(width: AppSpace.gap),
                  Expanded(child: cards.last),
                ],
              ),
            );
          }

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              cards.first,
              const SizedBox(height: AppSpace.gap),
              cards.last,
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
    required this.horizontal,
    required this.onTap,
  });

  final String title;
  final String caption;
  final String asset;
  final bool horizontal;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final artwork = DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.paperTint,
        borderRadius: BorderRadius.circular(AppSpace.gap),
      ),
      child: SizedBox(
        width: horizontal ? 64 : double.infinity,
        height: horizontal ? 64 : 84,
        child: Center(
          child: ArtworkStage(asset: asset, size: horizontal ? 56 : 78),
        ),
      ),
    );
    final copy = _CardCopy(title: title, caption: caption, showChevron: true);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        splashFactory:
            AppMotion.enabledOf(context) ? null : NoSplash.splashFactory,
        child: Padding(
          padding: const EdgeInsets.all(AppSpace.gap),
          child: horizontal
              ? Row(
                  children: [
                    artwork,
                    const SizedBox(width: AppSpace.gap),
                    Expanded(child: copy),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    artwork,
                    const SizedBox(height: AppSpace.small),
                    copy,
                  ],
                ),
        ),
      ),
    );
  }
}

class _CardCopy extends StatelessWidget {
  const _CardCopy({
    required this.title,
    required this.caption,
    required this.showChevron,
  });

  final String title;
  final String caption;
  final bool showChevron;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: type.labelLarge),
              const SizedBox(height: AppSpace.micro),
              Text(caption, style: type.bodySmall),
            ],
          ),
        ),
        if (showChevron) ...[
          const SizedBox(width: AppSpace.small),
          const Icon(Icons.chevron_right_rounded,
              size: 18, color: AppColors.accent),
        ],
      ],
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
          border: Border.all(color: AppColors.divider),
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
