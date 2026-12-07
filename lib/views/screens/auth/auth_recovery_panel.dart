// Adapted from clerk_flutter 0.0.18-beta, authentication/clerk_forgotten_password_panel.dart.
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
import 'auth_code_input.dart';
import 'auth_identifier_input.dart';
import 'auth_form_controls.dart';
import 'package:clerk_flutter/src/widgets/ui/closeable.dart';
import 'package:clerk_flutter/src/widgets/ui/common.dart';
import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/app_components.dart';
import 'auth_button.dart';

enum _ResetFlowState {
  unstarted,
  started,
  awaitingCode,
  awaitingReset;

  bool get isUnstarted => this == unstarted;

  bool get isAwaitingCode => this == awaitingCode;

  bool get isAwaitingReset => this == awaitingReset;
}

/// The [AuthRecoveryPanel] renders UI for the forgotten password
/// flow.
///
/// Initially the email address for the missing account is requested,
/// followed by a code and new password entry boxes
///
class AuthRecoveryPanel extends StatefulWidget {
  /// Constructor
  const AuthRecoveryPanel({super.key});

  /// Open the panel
  static Future<bool?> show(BuildContext context) async {
    return await showDialog(
      context: context,
      builder: (context) => const AuthRecoveryPanel(),
    );
  }

  @override
  State<AuthRecoveryPanel> createState() => _AuthRecoveryPanelState();
}

class _AuthRecoveryPanelState extends State<AuthRecoveryPanel> {
  final _identifierType = ValueNotifier(clerk.IdentifierType.emailAddress);

  _ResetFlowState _flowState = _ResetFlowState.unstarted;

  bool _obscured = true;
  String _code = '';
  String _identifier = '';
  String _password = '';
  String _confirmation = '';

  clerk.Strategy get _strategy => _identifierType.value.isPhoneNumber //
      ? clerk.Strategy.resetPasswordPhoneCode
      : clerk.Strategy.resetPasswordEmailCode;

  Future<void> _initiatePasswordReset(ClerkAuthState authState) async {
    setState(() {
      _flowState = _ResetFlowState.started;
      _code = '';
    });

    await authState.initiatePasswordReset(
      identifier: _identifierType.value.sanitize(_identifier),
      strategy: _strategy,
    );

    final newFlowState =
        authState.signIn?.status == clerk.Status.needsFirstFactor
            ? _ResetFlowState.awaitingCode
            : _ResetFlowState.unstarted;
    setState(() => _flowState = newFlowState);
  }

  Future<bool> _setCode(String code) async {
    setState(() => _code = code);
    return true;
  }

  void _toggleObscurePassword() => setState(() => _obscured = !_obscured);

  void _restartFlow() => setState(() => _flowState = _ResetFlowState.unstarted);

  Future<void> _submit(ClerkAuthState authState, BuildContext context) async {
    if ((minimumPasswordError(_password) ??
            authState.checkPassword(_password, _confirmation, context))
        case String errorMessage) {
      authState.handleError(
        clerk.ClerkError.clientAppError(message: errorMessage),
      );
    } else {
      final code = _code;
      setState(() => _flowState = _ResetFlowState.awaitingReset);
      await authState.attemptSignIn(
        strategy: _strategy,
        identifier: _identifier,
        password: _password,
        code: code,
      );
      if (context.mounted) {
        if (authState.isSignedIn) {
          Navigator.of(context).pop(true);
        } else {
          final l10ns = ClerkAuth.localizationsOf(context);
          authState.handleError(
            clerk.ClerkError.clientAppError(message: l10ns.resetFailed),
          );
          await _initiatePasswordReset(authState);
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authState = ClerkAuth.of(context);
    if (authState.isNotAvailable) {
      return emptyWidget;
    }

    final l10ns = ClerkAuth.localizationsOf(context);
    final factors = authState.env.config.firstFactors
        .where((f) => f.isPasswordResetter)
        .toList(growable: false);

    final themeExtension = ClerkAuth.themeExtensionOf(context);
    return AlertDialog(
      scrollable: true,
      backgroundColor: themeExtension.colors.background,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(AppRadius.card)),
      ),
      title: Column(
        children: [
          const OralynLogo(size: 44),
          const SizedBox(height: AppSpace.gap),
          Text(l10ns.forgottenPassword, textAlign: TextAlign.center),
        ],
      ),
      content: SizedBox(
        width: 380,
        child: Theme(
          data: Theme.of(context).copyWith(
            inputDecorationTheme:
                Theme.of(context).inputDecorationTheme.copyWith(
                      fillColor: AppColors.background,
                    ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Closeable(
                closed: _flowState.isUnstarted == false,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AuthIdentifierInput(
                      strategies: factors,
                      identifierType: _identifierType,
                      onChanged: (identifier) =>
                          _identifier = identifier.identifier,
                      onSubmit: (_) => _initiatePasswordReset(authState),
                    ),
                    verticalMargin12,
                    SizedBox(
                      width: double.infinity,
                      child: _ActionButton(
                        onPressed: () => _initiatePasswordReset(authState),
                        label: l10ns.sendMeTheCode,
                        isProcessing: _flowState.isAwaitingReset,
                      ),
                    ),
                  ],
                ),
              ),
              Closeable(
                closed: _flowState.isAwaitingCode == false,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AuthCodeInput(
                      key: const Key('code'),
                      code: _code,
                      subtitle: l10ns.enterTheCodeSentTo(_identifier),
                      onSubmit: _setCode,
                    ),
                    Closeable(
                      closed: _code.length == 6,
                      child: Column(
                        children: [
                          verticalMargin8,
                          Center(
                            child: TextButton(
                              onPressed: _restartFlow,
                              child: Text(l10ns.didntReceiveCode),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Closeable(
                      closed: _code.length != 6,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          verticalMargin16,
                          AuthChallengeField(
                            label: l10ns.newPassword,
                            obscureText: _obscured,
                            onObscure: _toggleObscurePassword,
                            onChanged: (password) => _password = password,
                            onSubmit: (_) => _submit(authState, context),
                          ),
                          verticalMargin8,
                          AuthChallengeField(
                            label: l10ns.newPasswordConfirmation,
                            obscureText: _obscured,
                            onObscure: _toggleObscurePassword,
                            onChanged: (conf) => _confirmation = conf,
                            onSubmit: (_) => _submit(authState, context),
                          ),
                          verticalMargin8,
                          SizedBox(
                            width: double.infinity,
                            child: _ActionButton(
                              onPressed: () => _submit(authState, context),
                              label: l10ns.resetPassword,
                              isProcessing: _flowState.isAwaitingReset,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  const _ActionButton({
    required this.onPressed,
    required this.label,
    this.isProcessing = false,
  });

  final VoidCallback onPressed;
  final String label;
  final bool isProcessing;

  @override
  Widget build(BuildContext context) {
    return AuthPrimaryButton(
      onPressed: isProcessing ? null : onPressed,
      label: label,
      busy: isProcessing,
    );
  }
}
