import 'package:flutter/material.dart';

import 'app_colors.dart';

abstract final class AppSpace {
  static const micro = 4.0;
  static const small = 8.0;
  static const gap = 12.0;
  static const medium = 16.0;
  static const page = 20.0;
  static const section = 24.0;
  static const large = 32.0;
}

abstract final class AppRadius {
  static const control = 14.0;
  static const card = 16.0;
  static const feature = 20.0;
}

abstract final class AppShadows {
  static const card = [
    BoxShadow(color: Color(0x09143059), blurRadius: 20, offset: Offset(0, 6)),
  ];
}

abstract final class AppTypography {
  static const family = 'Manrope';
  static const fallback = ['Inter', 'Roboto'];

  static const listTitle = TextStyle(
    fontFamily: family,
    fontSize: 15,
    height: 1.3,
    fontWeight: FontWeight.w700,
    color: AppColors.text,
  );
  static const listSubtitle = TextStyle(
    fontFamily: family,
    fontSize: 13,
    height: 1.4,
    fontWeight: FontWeight.w500,
    color: AppColors.secondaryText,
  );

  static const text = TextTheme(
    displaySmall: TextStyle(
        fontSize: 31,
        height: 1.15,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.9,
        color: AppColors.text),
    headlineMedium: TextStyle(
        fontSize: 26,
        height: 1.2,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.45,
        color: AppColors.text),
    headlineSmall: TextStyle(
        fontSize: 23,
        height: 1.24,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.35,
        color: AppColors.text),
    titleLarge: TextStyle(
        fontSize: 19,
        height: 1.28,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.24,
        color: AppColors.text),
    titleMedium: TextStyle(
        fontSize: 17,
        height: 1.34,
        fontWeight: FontWeight.w600,
        color: AppColors.text),
    bodyLarge: TextStyle(
        fontSize: 16,
        height: 1.5,
        fontWeight: FontWeight.w400,
        color: AppColors.text),
    bodyMedium: TextStyle(
        fontSize: 14,
        height: 1.51,
        fontWeight: FontWeight.w400,
        color: AppColors.text),
    bodySmall: TextStyle(
        fontSize: 12,
        height: 1.45,
        fontWeight: FontWeight.w500,
        color: AppColors.secondaryText),
    labelLarge: TextStyle(
        fontSize: 15,
        height: 1.3,
        fontWeight: FontWeight.w700,
        color: AppColors.text),
  );
}
