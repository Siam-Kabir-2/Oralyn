import 'package:flutter/material.dart';

import '../../../core/theme/app_motion.dart';

/// Animates the visible tab while leaving the tab subtree mounted.
class TabTransition extends StatefulWidget {
  const TabTransition({super.key, required this.index, required this.child});

  final int index;
  final Widget child;

  @override
  State<TabTransition> createState() => _TabTransitionState();
}

class _TabTransitionState extends State<TabTransition>
    with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(
    vsync: this,
    duration: AppMotion.transition,
    value: 1,
  );
  late final _progress = _controller.drive(CurveTween(curve: AppMotion.curve));

  @override
  void didUpdateWidget(TabTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.index != widget.index && AppMotion.enabledOf(context)) {
      _controller.forward(from: 0);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!AppMotion.enabledOf(context)) _controller.value = 1;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: _progress.drive(Tween(begin: .72, end: 1.0)),
        child: AnimatedBuilder(
          animation: _progress,
          child: widget.child,
          builder: (_, child) => Transform.translate(
            offset: Offset(0, 6 * (1 - _progress.value)),
            child: child,
          ),
        ),
      );
}
