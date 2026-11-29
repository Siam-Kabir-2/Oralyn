import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'artwork_stage.dart';

class IllustratedPanel extends StatelessWidget {
  const IllustratedPanel({
    super.key,
    required this.asset,
    required this.child,
  });

  final String asset;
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
            final stacked = constraints.maxWidth < 260 ||
                MediaQuery.textScalerOf(context).scale(16) > 20;
            if (stacked) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  child,
                  const SizedBox(height: 10),
                  Align(
                    alignment: Alignment.center,
                    child: ArtworkStage(asset: asset, size: 112),
                  ),
                ],
              );
            }

            return Row(
              children: [
                Expanded(flex: 6, child: child),
                const SizedBox(width: 5),
                Expanded(flex: 5, child: ArtworkStage(asset: asset, size: 130)),
              ],
            );
          }),
        ),
      );
}
