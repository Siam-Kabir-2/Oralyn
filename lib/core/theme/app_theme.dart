import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import 'app_colors.dart';
import 'app_tokens.dart';

abstract final class AppTheme {
  static ThemeData get light {
    final scheme = ColorScheme.fromSeed(
      seedColor: AppColors.accent,
      brightness: Brightness.light,
      primary: AppColors.accent,
      onPrimary: Colors.white,
      primaryContainer: AppColors.accentTint,
      onPrimaryContainer: AppColors.primaryDark,
      secondary: AppColors.primaryDark,
      onSecondary: Colors.white,
      secondaryContainer: AppColors.accentTint,
      onSecondaryContainer: AppColors.primaryDark,
      surface: AppColors.surface,
      onSurface: AppColors.text,
      onSurfaceVariant: AppColors.secondaryText,
      surfaceContainerLow: AppColors.surface,
      surfaceContainer: AppColors.surfaceMuted,
      surfaceContainerHigh: AppColors.paperTint,
      outline: AppColors.controlOutline,
      outlineVariant: AppColors.divider,
      error: AppColors.danger,
      errorContainer: AppColors.dangerSoft,
      onErrorContainer: AppColors.danger,
    );
    return ThemeData(
      useMaterial3: true,
      fontFamily: AppTypography.family,
      fontFamilyFallback: AppTypography.fallback,
      visualDensity: VisualDensity.standard,
      colorScheme: scheme,
      scaffoldBackgroundColor: AppColors.background,
      extensions: [
        ClerkThemeExtension(
          stylesBuilder: _AuthTextStyles.new,
          colors: const ClerkThemeColors(
            background: AppColors.surface,
            altBackground: AppColors.background,
            borderSide: AppColors.controlOutline,
            text: AppColors.text,
            icon: AppColors.ink,
            lightweightText: AppColors.secondaryText,
            error: AppColors.danger,
            accent: Color(0xFF2353C1),
          ),
        ),
      ],
      textTheme: AppTypography.text,
      dividerColor: AppColors.divider,
      cardTheme: CardThemeData(
        color: AppColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.card),
          side: const BorderSide(color: AppColors.surfaceOutline),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.paperTint,
        foregroundColor: AppColors.text,
        shape: Border(bottom: BorderSide(color: AppColors.divider)),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        titleTextStyle: TextStyle(
          fontFamily: AppTypography.family,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: AppColors.text,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(0, 52),
          backgroundColor: AppColors.ink,
          foregroundColor: Colors.white,
          textStyle: const TextStyle(
            fontFamily: AppTypography.family,
            fontSize: 15,
            fontWeight: FontWeight.w700,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.control),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(48, 48),
          foregroundColor: AppColors.accent,
          side: const BorderSide(color: AppColors.surfaceOutline),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppRadius.control)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.surface,
        indicatorColor: AppColors.accentTint,
        elevation: 0,
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(
              color: states.contains(WidgetState.selected)
                  ? AppColors.accent
                  : AppColors.secondaryText,
              size: 23,
            )),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? AppColors.accent : AppColors.secondaryText,
          );
        }),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surface,
        hintStyle: const TextStyle(color: AppColors.secondaryText),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 15,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.control),
          borderSide: const BorderSide(color: AppColors.controlOutline),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.control),
          borderSide: const BorderSide(color: AppColors.controlOutline),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.control),
          borderSide: const BorderSide(color: AppColors.accent, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.danger),
        ),
      ),
      listTileTheme: const ListTileThemeData(
        minTileHeight: 54,
        horizontalTitleGap: AppSpace.gap,
        titleTextStyle: AppTypography.listTitle,
        subtitleTextStyle: AppTypography.listSubtitle,
        iconColor: AppColors.accent,
        contentPadding: EdgeInsets.symmetric(
            horizontal: AppSpace.medium, vertical: AppSpace.micro),
      ),
      dividerTheme: const DividerThemeData(color: AppColors.divider),
      chipTheme: const ChipThemeData(
        backgroundColor: AppColors.surface,
        selectedColor: AppColors.illustrationWash,
        side: BorderSide(color: AppColors.divider),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.accent,
        linearTrackColor: AppColors.surfaceMuted,
      ),
      snackBarTheme: const SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.ink,
        contentTextStyle: TextStyle(color: Colors.white),
      ),
    );
  }
}

class _AuthTextStyles extends ClerkThemeStyles {
  _AuthTextStyles(this.colors) : super(colors: colors);

  final ClerkThemeColors colors;

  @override
  late final heading =
      AppTypography.listTitle.copyWith(fontSize: 18, color: colors.text);

  @override
  late final inputText = TextStyle(
    fontFamily: AppTypography.family,
    fontFamilyFallback: AppTypography.fallback,
    fontSize: 16,
    height: 1.7,
    color: colors.lightweightText,
  );

  @override
  late final text =
      AppTypography.listTitle.copyWith(fontSize: 13, color: colors.text);

  @override
  late final clickableText =
      text.copyWith(fontSize: 12.5, color: colors.accent);

  @override
  late final button =
      text.copyWith(fontSize: 13, overflow: TextOverflow.ellipsis);
}
