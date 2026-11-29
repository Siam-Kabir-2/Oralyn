import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

class AuthBackdrop extends StatelessWidget {
  const AuthBackdrop({super.key});

  @override
  Widget build(BuildContext context) => const RepaintBoundary(
        child: CustomPaint(painter: _BackdropPainter()),
      );
}

class _BackdropPainter extends CustomPainter {
  const _BackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final bounds = Offset.zero & size;
    canvas.drawRect(
      bounds,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            AppColors.surface,
            AppColors.tintedSurface,
            AppColors.softAccent,
          ],
          stops: [0, .47, 1],
        ).createShader(bounds),
    );
    final span = math.max(size.width, size.height);
    for (final (center, radius, color) in [
      (Offset(size.width * .98, size.height * .06), span * .56, AppColors.ice),
      (
        Offset(-size.width * .13, size.height * .57),
        span * .45,
        AppColors.softAccent
      ),
      (
        Offset(size.width * .88, size.height * .70),
        span * .32,
        AppColors.surface
      ),
    ]) {
      canvas.drawRect(
        bounds,
        Paint()
          ..shader = RadialGradient(
            colors: [color.withValues(alpha: .50), color.withValues(alpha: 0)],
          ).createShader(Rect.fromCircle(center: center, radius: radius)),
      );
    }

    final ink = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = .75
      ..color = AppColors.primaryDark.withValues(alpha: .12);
    final width = size.width;
    final height = size.height;
    for (var line = 0; line < 25; line++) {
      final gap = line * (height * .008);
      canvas.drawPath(
        Path()
          ..moveTo(-width * .13, height * .015 + gap)
          ..cubicTo(
            width * .19,
            -height * .12 + gap,
            width * .46,
            height * .25 + gap,
            width * 1.13,
            height * .045 + gap * 1.2,
          ),
        ink,
      );
    }
    ink.color = AppColors.primaryDark.withValues(alpha: .075);
    for (var line = 0; line < 14; line++) {
      final gap = line * 5.0;
      canvas.drawPath(
        Path()
          ..moveTo(-width * .18, height * .86 + gap)
          ..cubicTo(
            width * .26,
            height * .70 + gap,
            width * .69,
            height * 1.14 + gap,
            width * 1.08,
            height * .91 + gap,
          ),
        ink,
      );
    }
  }

  @override
  bool shouldRepaint(_BackdropPainter oldDelegate) => false;
}

class AuthScreeningIllustration extends StatelessWidget {
  const AuthScreeningIllustration({super.key, required this.height});

  final double height;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: RepaintBoundary(
          child: SizedBox(
            width: height * 1.24,
            height: height,
            child: const CustomPaint(painter: _ScreeningIllustrationPainter()),
          ),
        ),
      );
}

class _ScreeningIllustrationPainter extends CustomPainter {
  const _ScreeningIllustrationPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 272, size.height / 220);
    final wash = Paint()..color = AppColors.ice.withValues(alpha: .32);
    canvas.drawOval(const Rect.fromLTWH(8, 58, 249, 119), wash);
    canvas.drawOval(
      const Rect.fromLTWH(179, 13, 77, 77),
      Paint()..color = AppColors.softAccent.withValues(alpha: .7),
    );
    final frame = RRect.fromRectAndRadius(
      const Rect.fromLTWH(27, 20, 219, 173),
      const Radius.circular(34),
    );
    canvas.drawRRect(
      frame.shift(const Offset(0, 6)),
      Paint()..color = AppColors.primaryDark.withValues(alpha: .075),
    );
    canvas.drawRRect(
      frame,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            AppColors.surface,
            AppColors.tintedSurface,
            AppColors.softAccent
          ],
          stops: [0, .61, 1],
        ).createShader(frame.outerRect),
    );
    canvas.drawRRect(
      frame,
      Paint()
        ..color = AppColors.surface
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );

    final rim = Path()
      ..moveTo(70, 111)
      ..cubicTo(88, 98, 100, 76, 119, 82)
      ..cubicTo(127, 85, 131, 91, 136, 91)
      ..cubicTo(143, 91, 149, 84, 155, 82)
      ..cubicTo(174, 76, 185, 98, 202, 111)
      ..cubicTo(186, 135, 167, 154, 136, 154)
      ..cubicTo(105, 154, 86, 135, 70, 111)
      ..close();
    canvas.drawPath(
      rim,
      Paint()..shader = AppColors.primaryGradient.createShader(rim.getBounds()),
    );
    final cavity = Path()
      ..moveTo(80, 111)
      ..cubicTo(99, 101, 110, 95, 125, 100)
      ..quadraticBezierTo(136, 103, 147, 100)
      ..cubicTo(163, 95, 174, 103, 192, 111)
      ..cubicTo(180, 130, 162, 145, 136, 145)
      ..cubicTo(110, 145, 92, 130, 80, 111)
      ..close();
    canvas.drawPath(cavity, Paint()..color = AppColors.brandNavy);

    final palate = Path()
      ..moveTo(92, 111)
      ..quadraticBezierTo(120, 97, 136, 108)
      ..quadraticBezierTo(151, 97, 180, 111);
    canvas.drawPath(
      palate,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 2
        ..color = AppColors.ice,
    );
    final tongue = Path()
      ..moveTo(103, 132)
      ..cubicTo(113, 119, 128, 118, 136, 126)
      ..cubicTo(145, 118, 159, 119, 168, 132)
      ..quadraticBezierTo(136, 155, 103, 132)
      ..close();
    canvas.drawPath(
      tongue,
      Paint()
        ..shader = const LinearGradient(
          colors: [AppColors.skyBlue, AppColors.softAccent],
        ).createShader(tongue.getBounds()),
    );

    final corners = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = AppColors.primaryDark;
    for (final (x, y, sx, sy) in [
      (61.0, 61.0, 1, 1),
      (211.0, 61.0, -1, 1),
      (61.0, 161.0, 1, -1),
      (211.0, 161.0, -1, -1),
    ]) {
      canvas.drawPath(
        Path()
          ..moveTo(x, y + 13 * sy)
          ..lineTo(x, y + 5 * sy)
          ..quadraticBezierTo(x, y, x + 5 * sx, y)
          ..lineTo(x + 13 * sx, y),
        corners,
      );
    }
    final scanner = Paint()
      ..strokeWidth = 1.3
      ..shader = const LinearGradient(
        colors: [
          Color(0x0000B4D8),
          AppColors.cyan,
          Color(0x0000B4D8),
        ],
      ).createShader(const Rect.fromLTWH(54, 113, 164, 2));
    canvas.drawLine(const Offset(54, 114), const Offset(218, 114), scanner);
    canvas.drawCircle(
        const Offset(136, 114), 3.2, Paint()..color = AppColors.surface);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_ScreeningIllustrationPainter oldDelegate) => false;
}
