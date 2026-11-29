import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';

class AuthPrimaryButton extends StatelessWidget {
  const AuthPrimaryButton({
    super.key,
    required this.onPressed,
    required this.label,
    this.showArrow = false,
    this.busy = false,
  });

  final VoidCallback? onPressed;
  final String label;
  final bool showArrow;
  final bool busy;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
          borderRadius: BorderRadius.all(Radius.circular(AppRadius.control)),
          gradient: AppColors.primaryGradient,
        ),
        child: FilledButton(
          onPressed: onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: Colors.transparent,
            disabledBackgroundColor: Colors.transparent,
            foregroundColor: AppColors.surface,
            disabledForegroundColor: AppColors.surface,
            shadowColor: Colors.transparent,
            animationDuration: AppMotion.durationOf(
                context, const Duration(milliseconds: 130)),
            minimumSize: const Size.fromHeight(52),
          ),
          child: showArrow || busy
              ? Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Flexible(child: Text(label, textAlign: TextAlign.center)),
                    const SizedBox(width: AppSpace.small),
                    if (busy)
                      const SizedBox.square(
                        dimension: 17,
                        child: CircularProgressIndicator(
                          color: AppColors.surface,
                          strokeWidth: 2,
                        ),
                      )
                    else
                      const Icon(Icons.arrow_forward_rounded, size: 21),
                  ],
                )
              : Text(label, textAlign: TextAlign.center),
        ),
      );
}
