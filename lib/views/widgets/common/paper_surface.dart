import 'dart:math';
import 'dart:ui' show PointMode;

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

class PaperSurface extends StatelessWidget {
  const PaperSurface({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(
        children: [
          const Positioned.fill(
            child: IgnorePointer(
              child:
                  RepaintBoundary(child: CustomPaint(painter: _PaperGrain())),
            ),
          ),
          child,
        ],
      );
}

class _PaperGrain extends CustomPainter {
  const _PaperGrain();

  @override
  void paint(Canvas canvas, Size size) {
    final bounds = Offset.zero & size;
    canvas.save();
    canvas.clipRect(bounds);
    canvas.drawRect(
      bounds,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [AppColors.paperTint, AppColors.background],
          stops: [0, .7],
        ).createShader(bounds),
    );

    final random = Random(17);
    final count = (size.width * size.height / 40).round().clamp(0, 4800);
    final grain = List.generate(
        count,
        (_) => Offset(
              random.nextDouble() * size.width,
              random.nextDouble() * size.height,
            ));
    canvas.drawPoints(
      PointMode.points,
      grain,
      Paint()
        ..color = const Color(0x15315042)
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 1,
    );

    final line = Paint()
      ..color = const Color(0x12315042)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final center = Offset(size.width * .86, -28);
    for (final radius in [84.0, 100.0, 116.0, 132.0]) {
      canvas.drawArc(Rect.fromCircle(center: center, radius: radius), .17, 2.6,
          false, line);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_PaperGrain oldDelegate) => false;
}
