import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

InputDecoration authInputDecoration({
  required String label,
  required IconData icon,
  Widget? suffix,
  String? errorText,
}) =>
    InputDecoration(
      labelText: label,
      prefixIcon: Icon(icon),
      suffixIcon: suffix,
      errorText: errorText,
    );

class AuthPasswordVisibility extends StatelessWidget {
  const AuthPasswordVisibility({
    super.key,
    required this.obscured,
    required this.onPressed,
  });

  final bool obscured;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: obscured ? 'Show password' : 'Hide password',
        onPressed: onPressed,
        color: AppColors.secondaryText,
        icon: Icon(
          obscured ? Icons.visibility_off_outlined : Icons.visibility_outlined,
        ),
      );
}
