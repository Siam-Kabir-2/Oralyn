import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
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
  static const pages = [
    HomeScreen(),
    HistoryScreen(),
    DoctorsScreen(),
    ProfileScreen(),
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
        bottomNavigationBar: SafeArea(
          minimum: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: SizedBox(
            height: 68,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Row(
                  children: [
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(color: AppColors.divider),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.ink.withValues(alpha: .07),
                              blurRadius: 18,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: Row(
                          children: [
                            _NavItem(
                              icon: Icons.home_outlined,
                              selectedIcon: Icons.home_rounded,
                              label: 'Home',
                              selected: index == 0,
                              onTap: () => select(0),
                            ),
                            _NavItem(
                              icon: Icons.history_outlined,
                              selectedIcon: Icons.history_rounded,
                              label: 'History',
                              selected: index == 1,
                              onTap: () => select(1),
                            ),
                            _NavItem(
                              icon: Icons.medical_services_outlined,
                              selectedIcon: Icons.medical_services_rounded,
                              label: 'Care',
                              selected: index == 2,
                              onTap: () => select(2),
                            ),
                            _NavItem(
                              icon: Icons.person_outline_rounded,
                              selectedIcon: Icons.person_rounded,
                              label: 'Profile',
                              selected: index == 3,
                              onTap: () => select(3),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Material(
                      color: AppColors.ink,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(20)),
                      clipBehavior: Clip.antiAlias,
                      child: Tooltip(
                        message: 'Start a screening',
                        child: InkWell(
                          splashFactory: AppMotion.enabledOf(context)
                              ? null
                              : NoSplash.splashFactory,
                          onTap: () => _navigatorKeys[index]
                              .currentState
                              ?.pushNamed(AppRoutes.preparation),
                          child: const SizedBox(
                            width: 58,
                            height: 58,
                            child: Icon(Icons.add_a_photo_outlined,
                                color: Colors.white, size: 25),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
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
  Widget build(BuildContext context) => Expanded(
        child: Semantics(
          selected: selected,
          button: true,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(18),
            splashFactory:
                AppMotion.enabledOf(context) ? null : NoSplash.splashFactory,
            child: AnimatedContainer(
              duration: AppMotion.durationOf(context, AppMotion.feedback),
              curve: AppMotion.curve,
              height: 54,
              decoration: BoxDecoration(
                color: selected ? AppColors.mint : Colors.transparent,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  AnimatedSlide(
                    offset: selected ? const Offset(0, -.07) : Offset.zero,
                    duration: AppMotion.durationOf(context, AppMotion.feedback),
                    curve: AppMotion.curve,
                    child: Icon(selected ? selectedIcon : icon,
                        size: 21,
                        color:
                            selected ? AppColors.ink : AppColors.secondaryText),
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
                          fontWeight:
                              selected ? FontWeight.w700 : FontWeight.w500,
                          color: selected
                              ? AppColors.ink
                              : AppColors.secondaryText,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}
