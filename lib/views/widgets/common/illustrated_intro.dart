import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'artwork_stage.dart';

class IllustratedIntro extends StatelessWidget {
  const IllustratedIntro({
    super.key,
    required this.asset,
    required this.title,
    required this.description,
    this.artSize = 148,
  });

  final String asset;
  final String title;
  final String description;
  final double artSize;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Column(
      children: [
        ArtworkStage(asset: asset, size: artSize),
        const SizedBox(height: 14),
        Semantics(
          header: true,
          child: Text(title,
              textAlign: TextAlign.center,
              style: type.headlineMedium?.copyWith(height: 1.2)),
        ),
        const SizedBox(height: 8),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 310),
          child: Text(description,
              textAlign: TextAlign.center,
              style: type.bodyMedium?.copyWith(color: AppColors.secondaryText)),
        ),
      ],
    );
  }
}
