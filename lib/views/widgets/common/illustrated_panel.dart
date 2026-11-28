import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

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
            colors: [AppColors.paperTint, AppColors.surfaceMuted],
          ),
          border: Border.all(color: AppColors.divider),
          borderRadius: BorderRadius.circular(24),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(17, 16, 12, 16),
          child: LayoutBuilder(builder: (context, constraints) {
            final artwork = Image.asset(
              asset,
              fit: BoxFit.contain,
              excludeFromSemantics: true,
            );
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
                    child: SizedBox(height: 112, child: artwork),
                  ),
                ],
              );
            }

            return Row(
              children: [
                Expanded(flex: 6, child: child),
                const SizedBox(width: 5),
                Expanded(flex: 5, child: SizedBox(height: 157, child: artwork)),
              ],
            );
          }),
        ),
      );
}
