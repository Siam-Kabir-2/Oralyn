import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/tab_transition.dart';
import '../doctors/doctor_screens.dart';
import '../history/history_screens.dart';
import '../profile/profile_screens.dart';
import 'home_screen.dart';

class MainShell extends StatefulWidget {
  const MainShell({
    super.key,
    this.initialIndex = 0,
    this.connectionUnavailable = false,
    this.connectionPending = false,
    this.onRetryConnection,
    this.detailRouteFactory,
  });
  final int initialIndex;
  final bool connectionUnavailable;
  final bool connectionPending;
  final VoidCallback? onRetryConnection;
  final RouteFactory? detailRouteFactory;

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  late int index = widget.initialIndex.clamp(0, 3);
  final _navigatorKeys = List.generate(4, (_) => GlobalKey<NavigatorState>());
  final _tabNavigators = List<Widget?>.filled(4, null);
  late final _routeObservers = List.generate(
      4,
      (_) => _TabRouteObserver(() {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) setState(() {});
            });
          }));
  late final pages = [
    HomeScreen(onProfileTap: () => select(3)),
    const HistoryScreen(),
    const DoctorsScreen(),
    const ProfileScreen(),
  ];

  @override
  void initState() {
    super.initState();
    _tabNavigators[index] = _tabNavigator(index);
  }

  void select(int value) {
    if (index == value) {
      _navigatorKeys[value].currentState?.popUntil((route) => route.isFirst);
    } else {
      setState(() {
        index = value;
        _tabNavigators[value] ??= _tabNavigator(value);
      });
    }
  }

  Widget _tabNavigator(int tabIndex) => Navigator(
        key: _navigatorKeys[tabIndex],
        observers: [_routeObservers[tabIndex]],
        onGenerateRoute: (settings) =>
            settings.name == Navigator.defaultRouteName
                ? MaterialPageRoute<void>(
                    settings: settings,
                    builder: (_) => pages[tabIndex],
                  )
                : widget.detailRouteFactory?.call(settings) ??
                    AppRoutes.onGenerateRoute(settings),
      );

  @override
  Widget build(BuildContext context) {
    final activeNavigator = _navigatorKeys[index].currentState;
    final hasDetail = activeNavigator?.canPop() ?? false;
    return PopScope(
      canPop: !hasDetail && index == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (hasDetail) {
          activeNavigator?.pop();
        } else if (index != 0) {
          select(0);
        }
      },
      child: Scaffold(
        extendBody: false,
        body: Column(children: [
          if (widget.connectionUnavailable)
            Material(
              color: AppColors.warningSoft,
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                  child: Row(children: [
                    widget.connectionPending
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.cloud_off_outlined,
                            color: AppColors.warning, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        widget.connectionPending
                            ? 'Connecting to the server. You can browse the app now.'
                            : 'Server unavailable. Browse the app, then reconnect for private records and screening.',
                        style: const TextStyle(fontSize: 12.5),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Retry connection',
                      onPressed: widget.connectionPending
                          ? null
                          : widget.onRetryConnection,
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                    TextButton(
                      onPressed: () async {
                        await _navigatorKeys[index]
                            .currentState
                            ?.pushNamed(AppRoutes.apiSettings);
                        widget.onRetryConnection?.call();
                      },
                      child: const Text('Set up'),
                    ),
                  ]),
                ),
              ),
            ),
          Expanded(
            child: TabTransition(
              index: index,
              child: IndexedStack(
                index: index,
                children: List.generate(4,
                    (tabIndex) => _tabNavigators[tabIndex] ?? const SizedBox()),
              ),
            ),
          ),
        ]),
        bottomNavigationBar: _PatientNavigation(
          selectedIndex: index,
          onSelect: select,
          onScreening: hasDetail
              ? null
              : () => _navigatorKeys[index]
                  .currentState
                  ?.pushNamed(AppRoutes.preparation),
        ),
      ),
    );
  }
}

class _TabRouteObserver extends NavigatorObserver {
  _TabRouteObserver(this.onChanged);
  final VoidCallback onChanged;

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) =>
      onChanged();

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) =>
      onChanged();
}

class _PatientNavigation extends StatelessWidget {
  const _PatientNavigation({
    required this.selectedIndex,
    required this.onSelect,
    this.onScreening,
  });

  static const _destinations = [
    (Icons.home_outlined, Icons.home_rounded, 'Home'),
    (Icons.history_outlined, Icons.history_rounded, 'History'),
    (Icons.medical_services_outlined, Icons.medical_services_rounded, 'Care'),
    (Icons.person_outline_rounded, Icons.person_rounded, 'Profile'),
  ];

  final int selectedIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback? onScreening;

  @override
  Widget build(BuildContext context) => SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(16, 6, 16, 8),
        child: Center(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: Row(
              children: [
                Expanded(
                  child: DecoratedBox(
                    decoration: const BoxDecoration(
                      borderRadius:
                          BorderRadius.all(Radius.circular(AppRadius.card)),
                      boxShadow: AppShadows.card,
                    ),
                    child: Material(
                      color: AppColors.surface,
                      shape: const RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.all(Radius.circular(AppRadius.card)),
                        side: BorderSide(color: AppColors.surfaceOutline),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Padding(
                        padding: const EdgeInsets.all(AppSpace.micro),
                        child: Row(
                          children: [
                            for (final (index, (icon, selectedIcon, label))
                                in _destinations.indexed)
                              _NavItem(
                                icon: icon,
                                selectedIcon: selectedIcon,
                                label: label,
                                selected: selectedIndex == index,
                                onTap: () => onSelect(index),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                if (onScreening != null) ...[
                  const SizedBox(width: 10),
                  IconButton.filled(
                    tooltip: 'Start a screening',
                    style: IconButton.styleFrom(
                      backgroundColor: AppColors.brandPrimary,
                      foregroundColor: Colors.white,
                      fixedSize: const Size.square(50),
                      side: const BorderSide(color: AppColors.inkLight),
                      shape: const RoundedRectangleBorder(
                        borderRadius: BorderRadius.all(
                            Radius.circular(AppRadius.control)),
                      ),
                    ),
                    onPressed: onScreening,
                    icon: const Icon(Icons.add_a_photo_outlined, size: 24),
                  ),
                ],
              ],
            ),
          ),
        ),
      );
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final IconData selectedIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final animate = AppMotion.enabledOf(context);
    final progress = selected ? 1.0 : 0.0;
    return Expanded(
      child: Semantics(
        selected: selected,
        button: true,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppRadius.control),
          splashFactory: animate ? null : NoSplash.splashFactory,
          child: animate
              ? TweenAnimationBuilder<double>(
                  tween: Tween(end: progress),
                  duration: AppMotion.transition,
                  curve: AppMotion.curve,
                  builder: (_, value, __) => _face(value),
                )
              : _face(progress),
        ),
      ),
    );
  }

  Widget _face(double progress) => Ink(
        height: 48,
        decoration: BoxDecoration(
          color: AppColors.accentTint.withValues(alpha: progress),
          border: Border.all(
            color: AppColors.surfaceOutline.withValues(alpha: progress),
          ),
          borderRadius: BorderRadius.circular(AppRadius.control),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Transform.translate(
              offset: Offset(0, -progress),
              child: Transform.scale(
                scale: 1 + .06 * progress,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    if (progress < 1)
                      Icon(icon,
                          size: 21,
                          color: AppColors.secondaryText
                              .withValues(alpha: 1 - progress)),
                    if (progress > 0)
                      Icon(selectedIcon,
                          size: 21,
                          color: AppColors.primaryDark
                              .withValues(alpha: progress)),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 3),
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  label,
                  maxLines: 1,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.lerp(
                        FontWeight.w500, FontWeight.w700, progress),
                    color: Color.lerp(AppColors.secondaryText,
                        AppColors.primaryDark, progress),
                  ),
                ),
              ),
            ),
          ],
        ),
      );
}
