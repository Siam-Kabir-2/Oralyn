// Adapted from clerk_flutter 0.0.18-beta, ui/strategy_button.dart.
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

import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/widgets/ui/common.dart';
import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// The [AuthStrategyButton] is to be used with the authentication flow when working with
/// a an non-oAuth strategy
@immutable
class AuthStrategyButton extends StatelessWidget {
  /// Constructs a new [AuthStrategyButton].
  const AuthStrategyButton({
    super.key,
    required this.strategy,
    required this.onClick,
    this.safeIdentifier,
  });

  /// The oAuth provider this button represents.
  final clerk.Strategy strategy;

  /// The function called when a button is tapped
  final VoidCallback onClick;

  /// The safe identifier for the strategy
  final String? safeIdentifier;

  /// details for strategies we support
  static const _icons = {
    clerk.Strategy.totp: Icons.lock_clock,
    clerk.Strategy.backupCode: Icons.reorder_sharp,
    clerk.Strategy.emailLink: Icons.link_sharp,
    clerk.Strategy.emailCode: Icons.email,
    clerk.Strategy.phoneCode: Icons.textsms,
  };

  static bool _supports(clerk.Strategy strategy) =>
      _icons.containsKey(strategy);

  /// boolean to say whether the [Factor] can be displayed
  /// by this widget
  static bool supports(clerk.Factor factor) => _supports(factor.strategy);

  String _label(ClerkSdkLocalizations l10ns) {
    switch (strategy) {
      case clerk.Strategy.totp:
        return l10ns.signInUsingYourAuthenticatorApp;
      case clerk.Strategy.backupCode:
        return l10ns.signInWithOneOfYourBackupCodes;
      case clerk.Strategy.emailLink:
        if (safeIdentifier case String safeIdentifier) {
          return l10ns.signInByEmailLink(safeIdentifier);
        }
        return l10ns.signInByLinkSentToYourEmail;
      case clerk.Strategy.emailCode:
        if (safeIdentifier case String safeIdentifier) {
          return l10ns.signInByEmailCode(safeIdentifier);
        }
        return l10ns.signInByCodeSentToYourEmail;
      case clerk.Strategy.phoneCode:
        if (safeIdentifier case String safeIdentifier) {
          return l10ns.signInBySMSCode(safeIdentifier);
        }
        return l10ns.signInBySMSCodeToYourPhone;
    }

    throw clerk.ClerkError.clientAppError(
      message: l10ns.noAssociatedCodeRetrievalMethod(strategy.toString()),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_supports(strategy) == false) {
      return emptyWidget;
    }

    final localizations = ClerkAuth.localizationsOf(context);
    return OutlinedButton(
      onPressed: onClick,
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.primaryDark,
        minimumSize: const Size(0, 52),
        side: const BorderSide(color: AppColors.controlOutline),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.start,
        children: [
          Icon(_icons[strategy], size: 20),
          horizontalMargin8,
          Flexible(
            child: Text(
              _label(localizations),
              textAlign: TextAlign.start,
            ),
          ),
        ],
      ),
    );
  }
}
