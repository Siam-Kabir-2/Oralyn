import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';

class ArtworkCard extends StatefulWidget {
  const ArtworkCard({
    super.key,
    required this.asset,
    required this.child,
    this.onTap,
    this.minimumHeight = 160,
    this.padding = const EdgeInsets.all(16),
    this.imageAlignment = Alignment.center,
    this.scrim = const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0x1612322A), Color(0xD0123028), Color(0xFF102B23)],
      stops: [0, .58, 1],
    ),
  });

  final String asset;
  final Widget child;
  final VoidCallback? onTap;
  final double minimumHeight;
  final EdgeInsetsGeometry padding;
  final AlignmentGeometry imageAlignment;
  final Gradient scrim;

  @override
  State<ArtworkCard> createState() => _ArtworkCardState();
}

class _ArtworkCardState extends State<ArtworkCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      constraints: BoxConstraints(minHeight: widget.minimumHeight),
      padding: widget.padding,
      alignment: Alignment.bottomLeft,
      child: widget.child,
    );

    return Material(
      color: AppColors.ink,
      borderRadius: BorderRadius.circular(22),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned.fill(
            child: AnimatedScale(
              scale: _pressed && AppMotion.enabledOf(context) ? 1.035 : 1,
              duration: AppMotion.durationOf(context, AppMotion.feedback),
              curve: AppMotion.curve,
              child: Image.asset(
                widget.asset,
                fit: BoxFit.cover,
                alignment: widget.imageAlignment,
                excludeFromSemantics: true,
              ),
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(gradient: widget.scrim),
            ),
          ),
          Positioned.fill(
            child: IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: Border.all(color: const Color(0x30FFFFF7)),
                  borderRadius: BorderRadius.circular(22),
                ),
              ),
            ),
          ),
          if (widget.onTap == null)
            content
          else
            Material(
              type: MaterialType.transparency,
              child: InkWell(
                onTap: widget.onTap,
                splashFactory: AppMotion.enabledOf(context)
                    ? null
                    : NoSplash.splashFactory,
                onHighlightChanged: (pressed) =>
                    setState(() => _pressed = pressed),
                child: content,
              ),
            ),
        ],
      ),
    );
  }
}
