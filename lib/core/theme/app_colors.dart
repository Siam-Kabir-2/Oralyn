import 'package:flutter/material.dart';

abstract final class AppColors {
  static const brandNavy = Color(0xFF03045E);
  static const primaryDark = Color(0xFF023E8A);
  static const brandPrimary = Color(0xFF0077B6);
  static const mediumBlue = Color(0xFF0096C7);
  static const cyan = Color(0xFF00B4D8);
  static const skyBlue = Color(0xFF48CAE4);
  static const ice = Color(0xFF90E0EF);
  static const paleBlue = Color(0xFFADE8F4);
  static const softAccent = Color(0xFFCAF0F8);

  static const background = Color(0xFFF8FAFC);
  static const surface = Color(0xFFFFFFFF);
  static const tintedSurface = Color(0xFFEDF8FC);
  static const text = Color(0xFF0F172A);
  static const secondaryText = Color(0xFF64748B);
  static const disabled = Color(0xFF94A3B8);
  static const divider = Color(0xFFE2E8F0);
  static const surfaceOutline = divider;
  static const controlOutline = secondaryText;

  static const ink = brandNavy;
  static const inkLight = primaryDark;
  static const accent = brandPrimary;
  static const accentTint = softAccent;
  static const illustrationWash = tintedSurface;
  static const illustrationHalo = softAccent;
  static const blue = primaryDark;
  static const cyanSoft = tintedSurface;
  static const paperTint = tintedSurface;
  static const surfaceMuted = background;

  static const primaryGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [brandPrimary, primaryDark],
  );
  static const lightGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [surface, softAccent],
  );

  static const success = Color(0xFF15803D);
  static const successSoft = Color(0xFFF0FDF4);
  static const clinicalVariation = Color(0xFF1D4ED8);
  static const clinicalVariationSoft = Color(0xFFEFF6FF);
  static const warning = Color(0xFFB45309);
  static const warningSoft = Color(0xFFFFFBEB);
  static const danger = Color(0xFFB91C1C);
  static const dangerSoft = Color(0xFFFEF2F2);
}
