import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

class PaperSurface extends StatelessWidget {
  const PaperSurface({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ColoredBox(
        color: AppColors.background,
        child: child,
      );
}
