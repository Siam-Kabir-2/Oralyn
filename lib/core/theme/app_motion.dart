import 'package:flutter/material.dart';

abstract final class AppMotion {
  static const feedback = Duration(milliseconds: 160);
  static const transition = Duration(milliseconds: 220);
  static const exit = Duration(milliseconds: 180);
  static const curve = Curves.easeOutCubic;

  static bool enabledOf(BuildContext context) =>
      !MediaQuery.disableAnimationsOf(context);

  static Duration durationOf(BuildContext context, Duration duration) =>
      enabledOf(context) ? duration : Duration.zero;
}
