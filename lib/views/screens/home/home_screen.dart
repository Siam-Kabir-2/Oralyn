import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../models/screening_result.dart';
import '../../../services/screening_history_service.dart';
import '../../../services/screening_history_updates.dart';
import '../../../services/review_request_service.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/artwork_card.dart';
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
                  Text('Explore care',
                      style: Theme.of(context).textTheme.titleLarge),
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
                                color: AppColors.teal),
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
    final displayName = name == null || name.isEmpty ? 'Oralyn member' : name;
    final parts = displayName.split(RegExp(r'\s+'));
    final initials = parts.take(2).map((part) => part[0]).join().toUpperCase();
    return Row(
      children: [
        Container(
          width: 46,
          height: 46,
          decoration: BoxDecoration(
            color: AppColors.mint,
            border: Border.all(color: AppColors.divider),
            shape: BoxShape.circle,
          ),
          child: Center(
            child: Text(initials,
                style: const TextStyle(
                    color: AppColors.ink,
                    fontSize: 13,
                    fontWeight: FontWeight.w700)),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Welcome to Oralyn',
                style: Theme.of(context).textTheme.bodySmall,
              ),
              const SizedBox(height: 2),
              Text(
                displayName,
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ],
          ),
        ),
        IconButton.filledTonal(
          tooltip: 'Case messages',
          style: IconButton.styleFrom(
            minimumSize: const Size(48, 48),
            backgroundColor: AppColors.surface,
            foregroundColor: AppColors.ink,
            side: const BorderSide(color: AppColors.divider),
          ),
          onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => const CaseConversationsScreen(isDoctor: false),
          )),
          icon: const Icon(Icons.chat_bubble_outline_rounded, size: 21),
        ),
      ],
    );
  }
}

class _ScreeningHero extends StatelessWidget {
  const _ScreeningHero({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          final largeText = MediaQuery.textScalerOf(context).scale(16) > 20;
          final fullWidth = largeText || constraints.maxWidth < 310;
          final textTheme = Theme.of(context).textTheme;
          return ArtworkCard(
            asset: 'assets/images/home_screening_hero.webp',
            imageAlignment: Alignment.centerRight,
            minimumHeight: fullWidth ? 210 : 238,
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
            scrim: fullWidth
                ? const LinearGradient(
                    begin: Alignment.topRight,
                    end: Alignment.bottomLeft,
                    colors: [Color(0xBA102D26), Color(0xFF102D26)],
                  )
                : const LinearGradient(
                    colors: [
                      Color(0xFF102D26),
                      Color(0xF0102D26),
                      Color(0x00102D26),
                    ],
                    stops: [0, .46, .91],
                  ),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: fullWidth
                    ? constraints.maxWidth
                    : ((constraints.maxWidth - 40) * .62)
                        .clamp(185.0, 295.0)
                        .toDouble(),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Oral screening',
                    style: textTheme.headlineMedium?.copyWith(
                      color: Colors.white,
                      fontSize: 31,
                      letterSpacing: -.75,
                    ),
                  ),
                  const SizedBox(height: 9),
                  Text(
                    'Take a photo of the area you’re concerned about for guidance on next steps.',
                    style: textTheme.bodyMedium
                        ?.copyWith(color: AppColors.onArtworkMuted),
                  ),
                  const SizedBox(height: 20),
                  FilledButton.icon(
                    onPressed: onTap,
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.mint,
                      foregroundColor: AppColors.ink,
                      minimumSize: const Size(0, 49),
                      padding: const EdgeInsets.symmetric(horizontal: 15),
                    ),
                    icon: const Icon(Icons.camera_alt_outlined, size: 19),
                    label: const Text('Start screening'),
                  ),
                ],
              ),
            ),
          );
        },
      );
}

class _CareShortcuts extends StatelessWidget {
  const _CareShortcuts();

  @override
  Widget build(BuildContext context) {
    final titleStyle =
        Theme.of(context).textTheme.titleMedium?.copyWith(color: Colors.white);
    final captionStyle = Theme.of(context)
        .textTheme
        .bodySmall
        ?.copyWith(color: AppColors.onArtworkMuted);
    final shortcuts = [
      (
        'Oral health',
        'Care guides',
        'assets/images/oral_health_card.webp',
        AppRoutes.education
      ),
      (
        'Find care',
        'Verified doctors',
        'assets/images/find_care_card.webp',
        AppRoutes.doctorSearch
      ),
    ];

    return LayoutBuilder(builder: (context, constraints) {
      final useColumns = constraints.maxWidth >= 300 &&
          MediaQuery.textScalerOf(context).scale(16) <= 21;
      final tileWidth =
          useColumns ? (constraints.maxWidth - 12) / 2 : constraints.maxWidth;
      return Wrap(
        spacing: 12,
        runSpacing: 12,
        children: [
          for (final (title, caption, asset, route) in shortcuts)
            SizedBox(
              width: tileWidth,
              child: ArtworkCard(
                asset: asset,
                padding: const EdgeInsets.fromLTRB(13, 16, 13, 13),
                onTap: () => Navigator.pushNamed(context, route),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: titleStyle),
                          const SizedBox(height: 2),
                          Text(caption, style: captionStyle),
                        ],
                      ),
                    ),
                    const SizedBox(width: 5),
                    ExcludeSemantics(
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: const Color(0x26FFFFFF),
                          border: Border.all(color: const Color(0x45FFFFFF)),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.arrow_outward_rounded,
                            color: Colors.white, size: 17),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    });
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
