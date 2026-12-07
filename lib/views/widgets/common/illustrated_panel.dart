import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'artwork_stage.dart';

class IllustratedPanel extends StatelessWidget {
  const IllustratedPanel({
    super.key,
    required this.asset,
    required this.artSize,
    required this.child,
  });

  final String asset;
  final double artSize;
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.illustrationWash, AppColors.accentTint],
          ),
          borderRadius: BorderRadius.circular(AppRadius.feature),
          border: Border.all(color: AppColors.surfaceOutline),
        ),
        child: Padding(
          padding: const EdgeInsets.all(AppSpace.medium),
          child: LayoutBuilder(builder: (context, constraints) {
            final stacked = constraints.maxWidth < 280 ||
                MediaQuery.textScalerOf(context).scale(16) > 20;
            if (stacked) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  child,
                  const SizedBox(height: 10),
                  Align(
                    alignment: Alignment.center,
                    child: ArtworkStage(asset: asset, size: artSize),
                  ),
                ],
              );
            }

            return Row(
              children: [
                Expanded(child: child),
                const SizedBox(width: AppSpace.small),
                ArtworkStage(asset: asset, size: artSize),
              ],
            );
          }),
        ),
      );
}
