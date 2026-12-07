import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../services/patient_notification_state.dart';
import '../../widgets/common/tab_transition.dart';
import '../doctors/doctor_screens.dart';
import '../history/history_screens.dart';
import '../messages/case_chat_screen.dart';
import 'home_screen.dart';

class MainShell extends StatelessWidget {
  const MainShell({
    super.key,
    this.initialIndex = 0,
    this.detailRouteFactory,
  });
  final int initialIndex;
  final RouteFactory? detailRouteFactory;

  @override
  Widget build(BuildContext context) {
    final tabs = _PatientTabs(
      initialIndex: initialIndex,
      detailRouteFactory: detailRouteFactory,
    );
    if (PatientNotificationScope.maybeOf(context) != null) return tabs;
    final accountId = context.findAncestorWidgetOfExactType<ClerkAuth>() == null
        ? null
        : ClerkAuth.userOf(context)?.id;
    return PatientNotificationScope(
      key: ValueKey(accountId),
      accountId: accountId,
      child: tabs,
    );
  }
}

class _PatientTabs extends StatefulWidget {
  const _PatientTabs({required this.initialIndex, this.detailRouteFactory});

  final int initialIndex;
  final RouteFactory? detailRouteFactory;

  @override
  State<_PatientTabs> createState() => _PatientTabsState();
}

class _PatientTabsState extends State<_PatientTabs> {
  late int index = widget.initialIndex.clamp(0, 3);
  final _navigatorKeys = List.generate(4, (_) => GlobalKey<NavigatorState>());
  final _tabNavigators = List<Widget?>.filled(4, null);
  late final _chatActive = ValueNotifier(index == 3);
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
    _chatActive.value = value == 3;
  }

  @override
  void dispose() {
    _chatActive.dispose();
    super.dispose();
  }

  Widget _tabNavigator(int tabIndex) => Navigator(
        key: _navigatorKeys[tabIndex],
        observers: [_routeObservers[tabIndex]],
        onGenerateRoute: (settings) =>
            settings.name == Navigator.defaultRouteName
                ? MaterialPageRoute<void>(
                    settings: settings,
                    builder: (context) => tabIndex == 3
                        ? ValueListenableBuilder<bool>(
                            valueListenable: _chatActive,
                            builder: (_, active, __) => CaseConversationsScreen(
                              isDoctor: false,
                              embedded: true,
                              active: active,
                              service: PatientNotificationScope.maybeOf(context)
                                  ?.service
                                  .messages,
                            ),
                          )
                        : pages[tabIndex],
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
        body: TabTransition(
          index: index,
          child: IndexedStack(
            index: index,
            children: List.generate(
              4,
              (tabIndex) => TickerMode(
                enabled: tabIndex == index,
                child: _tabNavigators[tabIndex] ?? const SizedBox(),
              ),
            ),
          ),
        ),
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
    (Icons.chat_bubble_outline_rounded, Icons.chat_bubble_rounded, 'Chat'),
  ];

  final int selectedIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback? onScreening;

  @override
  Widget build(BuildContext context) {
    final notifications = PatientNotificationScope.maybeOf(context)!;
    return ListenableBuilder(
      listenable: notifications,
      builder: (context, _) => _navigation(notifications.hasUnreadChats),
    );
  }

  Widget _navigation(bool hasUnreadChats) => SafeArea(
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
                                unread: index == 3 && hasUnreadChats,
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
    required this.unread,
    required this.onTap,
  });

  final IconData icon;
  final IconData selectedIcon;
  final String label;
  final bool selected;
  final bool unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final animate = AppMotion.enabledOf(context);
    final progress = selected ? 1.0 : 0.0;
    return Expanded(
      child: Semantics(
        selected: selected,
        button: true,
        value: unread ? 'Unread messages' : null,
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
                  clipBehavior: Clip.none,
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
                    if (unread)
                      PositionedDirectional(
                        top: -2,
                        end: -3,
                        child: DecoratedBox(
                          key: const ValueKey('chat-unread-dot'),
                          decoration: BoxDecoration(
                            color: AppColors.danger,
                            shape: BoxShape.circle,
                            border: Border.all(
                                color: AppColors.surface, width: 1.5),
                          ),
                          child: const SizedBox.square(dimension: 9),
                        ),
                      ),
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
