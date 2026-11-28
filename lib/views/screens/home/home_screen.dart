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
import '../messages/case_chat_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, this.historyRepository, this.onProfileTap});
  final ScreeningHistoryRepository? historyRepository;
  final VoidCallback? onProfileTap;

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
                padding: const EdgeInsets.fromLTRB(
                    AppSpace.page, AppSpace.gap, AppSpace.page, AppSpace.large),
                children: [
                  _HomeHeader(onProfileTap: widget.onProfileTap),
                  const SizedBox(height: 23),
                  _ScreeningHero(
                    onTap: () =>
                        Navigator.pushNamed(context, AppRoutes.preparation),
                  ),
                  const SizedBox(height: 23),
                  const SectionHeader(title: 'Explore care'),
                  const SizedBox(height: 4),
                  const _CareShortcuts(),
                  const SizedBox(height: 17),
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
                        return _ActivityMessage(
                          icon: Icons.history_rounded,
                          title: 'Recent screening unavailable',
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

class _ActivityMessage extends StatelessWidget {
  const _ActivityMessage(
      {required this.icon,
      required this.title,
      required this.description,
      this.onTap});

  final IconData icon;
  final String title;
  final String description;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Card(
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 13, vertical: 3),
          leading: CircleAvatar(
            backgroundColor: AppColors.illustrationWash,
            foregroundColor: AppColors.accent,
            child: Icon(icon, size: 20),
          ),
          title: Text(title, style: Theme.of(context).textTheme.titleMedium),
          subtitle:
              Text(description, style: Theme.of(context).textTheme.bodySmall),
          trailing:
              onTap == null ? null : const Icon(Icons.chevron_right_rounded),
          onTap: onTap,
        ),
      );
}

class _HomeHeader extends StatelessWidget {
  const _HomeHeader({this.onProfileTap});
  final VoidCallback? onProfileTap;

  @override
  Widget build(BuildContext context) {
    final name = context.findAncestorWidgetOfExactType<ClerkAuth>() == null
        ? null
        : ClerkAuth.userOf(context)?.name.trim();
    final greeting = name == null || name.isEmpty
        ? 'Welcome to Oralyn'
        : 'Welcome back, ${name.split(RegExp(r'\s+')).first}';
    final type = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const OralynLogo(size: 33),
            const SizedBox(width: 10),
            Expanded(child: Text('Oralyn', style: type.titleLarge)),
            IconButton(
              tooltip: 'Case messages',
              style: IconButton.styleFrom(
                backgroundColor: AppColors.illustrationWash,
                foregroundColor: AppColors.ink,
                minimumSize: const Size(48, 48),
              ),
              onPressed: () =>
                  Navigator.of(context).push(MaterialPageRoute<void>(
                builder: (_) => const CaseConversationsScreen(isDoctor: false),
              )),
              icon: const Icon(Icons.chat_bubble_outline_rounded, size: 21),
            ),
            if (onProfileTap != null)
              IconButton(
                  tooltip: 'Open profile',
                  onPressed: onProfileTap,
                  icon: const Icon(Icons.account_circle_outlined),
                  color: AppColors.primaryDark),
          ],
        ),
        const SizedBox(height: 16),
        Text(greeting, style: type.bodySmall),
        const SizedBox(height: 6),
        Semantics(
          header: true,
          child: Text('Better oral health\nstarts here.',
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
    final art = const ArtworkStage(
        asset: AppArtwork.screening, size: 144, reveal: true);
    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('AI-assisted screening',
            style: type.bodySmall
                ?.copyWith(color: Colors.white, fontWeight: FontWeight.w700)),
        const SizedBox(height: AppSpace.small),
        Text('Look inside\nyour mouth',
            style: type.headlineMedium
                ?.copyWith(color: Colors.white, fontSize: 25, height: 1.13)),
        const SizedBox(height: AppSpace.small),
        Text('Take a photo of a change you’ve noticed.',
            style: type.bodyMedium?.copyWith(color: Colors.white)),
      ],
    );

    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.bottomLeft,
          end: Alignment.topRight,
          colors: [AppColors.primaryDark, AppColors.accent],
        ),
        borderRadius: BorderRadius.circular(AppRadius.feature),
        boxShadow: AppShadows.card,
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.page),
        child: LayoutBuilder(builder: (context, constraints) {
          final sideBySide = constraints.maxWidth >= 276 &&
              MediaQuery.textScalerOf(context).scale(16) <= 21;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (sideBySide)
                Row(children: [
                  Expanded(flex: 6, child: copy),
                  Expanded(flex: 5, child: art)
                ])
              else ...[
                Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: SizedBox.square(dimension: 94, child: art)),
                copy,
              ],
              const SizedBox(height: AppSpace.medium),
              FilledButton.icon(
                onPressed: onTap,
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: AppColors.primaryDark,
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(
                      horizontal: AppSpace.medium, vertical: AppSpace.small),
                ),
                icon: const Icon(Icons.center_focus_strong_rounded, size: 19),
                label: const Text('Start screening'),
              ),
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
          padding: const EdgeInsets.all(AppSpace.gap),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Spacer(),
                  Image.asset(asset,
                      width: 60,
                      height: 60,
                      fit: BoxFit.contain,
                      excludeFromSemantics: true),
                  const Spacer(),
                  const Icon(Icons.arrow_outward_rounded,
                      size: 17, color: AppColors.accent),
                ],
              ),
              const SizedBox(height: AppSpace.small),
              Text(title, style: type.titleMedium),
              const SizedBox(height: AppSpace.micro),
              Text(caption, style: type.bodySmall),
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
