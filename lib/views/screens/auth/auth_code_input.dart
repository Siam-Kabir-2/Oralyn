// Adapted from clerk_flutter 0.0.18-beta, ui/clerk_code_input.dart.
// Oralyn applies the shared auth appearance to the Clerk flow.
//
// MIT License
//
// Copyright (c) 2024 Clerk
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import 'package:clerk_flutter/src/widgets/control/clerk_auth.dart';
import 'auth_form_controls.dart';
import 'package:clerk_flutter/src/widgets/ui/common.dart';
import 'auth_code_digits.dart';
import 'package:flutter/material.dart';

/// Widget which wraps a [AuthCodeDigits] widget, providing
/// [title] and [subtitle] etc
class AuthCodeInput extends StatelessWidget {
  /// Construct a [AuthCodeInput]
  const AuthCodeInput({
    super.key,
    required this.onSubmit,
    this.onChanged,
    this.focusNode,
    this.title,
    this.subtitle,
    this.isSmall = false,
    this.code = '',
    this.isTextual = false,
  });

  /// Title for the input
  final String? title;

  /// Subtitle for the input
  final String? subtitle;

  /// Function to call when code is submitted
  final Future<bool> Function(String) onSubmit;

  /// Function to call when code is changed
  /// Note that this is only invoked when [isTextual] is true
  final ValueChanged<String>? onChanged;

  /// Should the input boxes be compressed?
  final bool isSmall;

  /// focus node
  final FocusNode? focusNode;

  /// Kicker to update the code from outside
  final String code;

  /// Requires textual rather than six-digit code
  final bool isTextual;

  @override
  Widget build(BuildContext context) {
    final themeExtension = ClerkAuth.themeExtensionOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (title case String title)
          Text(
            title,
            textAlign: TextAlign.start,
            style: subtitle is String
                ? themeExtension.styles.heading
                : themeExtension.styles.subheading,
          ),
        if (subtitle case String subtitle)
          Padding(
            padding: topPadding8,
            child: Text(
              subtitle,
              textAlign: TextAlign.start,
              style: themeExtension.styles.subheading,
            ),
          ),
        verticalMargin12,
        if (isTextual) //
          AuthChallengeField(
            autofocus: true,
            focusNode: focusNode,
            onSubmit: onSubmit,
            onChanged: onChanged,
          )
        else //
          AuthCodeDigits(
            isSmall: isSmall,
            focusNode: focusNode,
            code: code,
            onSubmit: onSubmit,
          ),
      ],
    );
  }
}
