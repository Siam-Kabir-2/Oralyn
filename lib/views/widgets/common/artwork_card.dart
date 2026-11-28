import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

class ArtworkCard extends StatelessWidget {
  const ArtworkCard({
    super.key,
    required this.asset,
    required this.child,
    this.onTap,
    this.minimumHeight = 160,
    this.imageAlignment = Alignment.center,
    this.scrim = const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0x160B211B), Color(0xB5092019), Color(0xFF0B211B)],
      stops: [0, .55, 1],
    ),
  });

  final String asset;
  final Widget child;
  final VoidCallback? onTap;
  final double minimumHeight;
  final AlignmentGeometry imageAlignment;
  final Gradient scrim;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      constraints: BoxConstraints(minHeight: minimumHeight),
      padding: const EdgeInsets.all(16),
      alignment: Alignment.bottomLeft,
      child: child,
    );

    return Material(
      color: AppColors.ink,
      borderRadius: BorderRadius.circular(22),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned.fill(
            child: Image.asset(
              asset,
              fit: BoxFit.cover,
              alignment: imageAlignment,
              excludeFromSemantics: true,
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(decoration: BoxDecoration(gradient: scrim)),
          ),
          if (onTap == null)
            content
          else
            Material(
              type: MaterialType.transparency,
              child: InkWell(onTap: onTap, child: content),
            ),
        ],
      ),
    );
  }
}
