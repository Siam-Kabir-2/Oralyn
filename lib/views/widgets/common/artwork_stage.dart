import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';

class ArtworkStage extends StatelessWidget {
  const ArtworkStage({
    super.key,
    required this.asset,
    required this.size,
    this.reveal = false,
  });

  final String asset;
  final double size;
  final bool reveal;

  @override
  Widget build(BuildContext context) {
    final artwork =
        Image.asset(asset, fit: BoxFit.contain, excludeFromSemantics: true);
    return SizedBox.square(
      dimension: size,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const DecoratedBox(
              decoration: BoxDecoration(
            gradient: RadialGradient(
              colors: [AppColors.illustrationHalo, Color(0x00CAF0F8)],
              stops: [.16, .92],
            ),
          )),
          if (reveal && AppMotion.enabledOf(context))
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: 1),
              duration: AppMotion.transition,
              curve: AppMotion.curve,
              builder: (_, progress, child) => Transform.translate(
                offset: Offset(0, 5 * (1 - progress)),
                child: child,
              ),
              child: artwork,
            )
          else
            artwork,
        ],
      ),
    );
  }
}
