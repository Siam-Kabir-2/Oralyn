import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

class PaperSurface extends StatelessWidget {
  const PaperSurface({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              AppColors.paperTint,
              AppColors.background,
              AppColors.background
            ],
            stops: [0, .46, 1],
          ),
        ),
        child: child,
      );
}
