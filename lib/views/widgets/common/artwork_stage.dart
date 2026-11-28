import 'dart:math' as math;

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
          const CustomPaint(painter: _ArtworkBackdrop()),
          if (reveal && AppMotion.enabledOf(context))
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: 1),
              duration: const Duration(milliseconds: 540),
              curve: AppMotion.curve,
              builder: (_, progress, child) => Transform.translate(
                offset: Offset(0, 8 * (1 - progress)),
                child:
                    Transform.scale(scale: .93 + .07 * progress, child: child),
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

class _ArtworkBackdrop extends CustomPainter {
  const _ArtworkBackdrop();

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * .5, size.height * .52);
    final halo =
        Rect.fromCircle(center: center, radius: size.shortestSide * .49);
    canvas.drawOval(
        halo,
        Paint()
          ..shader = const RadialGradient(
            colors: [AppColors.illustrationHalo, Color(0x00ECD5DB)],
            stops: [.29, 1],
          ).createShader(halo));

    final trace = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1
      ..color = AppColors.illustrationLine;
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(-math.pi / 6);
    final orbit = Rect.fromCenter(
        center: Offset.zero,
        width: size.width * .95,
        height: size.height * .64);
    canvas.drawArc(orbit, .12, 1.45, false, trace);
    canvas.drawArc(orbit, math.pi + .25, 1.23, false, trace);
    canvas.restore();

    final point = Paint()..color = AppColors.accent.withValues(alpha: .62);
    canvas.drawCircle(Offset(size.width * .82, size.height * .21), 2.5, point);
    canvas.drawCircle(Offset(size.width * .16, size.height * .75), 1.7, point);
  }

  @override
  bool shouldRepaint(_ArtworkBackdrop oldDelegate) => false;
}
