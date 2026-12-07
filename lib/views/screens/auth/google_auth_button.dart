import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';

import '../../../core/theme/app_tokens.dart';

class GoogleAuthButton extends StatefulWidget {
  const GoogleAuthButton({
    super.key,
    required this.label,
    required this.onBusyChanged,
    required this.onVerifySignIn,
    required this.onFinishRegistration,
    this.enabled = true,
  });

  final String label;
  final ValueChanged<bool> onBusyChanged;
  final VoidCallback onVerifySignIn;
  final VoidCallback onFinishRegistration;
  final bool enabled;

  @override
  State<GoogleAuthButton> createState() => _GoogleAuthButtonState();
}

class _GoogleAuthButtonState extends State<GoogleAuthButton> {
  static final _callback = Uri(
    scheme: 'com.oralyn.oralyn',
    host: 'clerk-callback',
  );

  bool _busy = false;
  String? _error;

  void _showError(String message) {
    if (mounted) setState(() => _error = message);
  }

  Future<void> _authenticate(ClerkAuthState auth) async {
    if (_busy || !widget.enabled) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    widget.onBusyChanged(true);

    try {
      final attempt = await auth.safelyCall(
        context,
        () async {
          await auth.oauthSignIn(
            strategy: clerk.Strategy.oauthGoogle,
            redirect: _callback,
          );
          return auth.signIn;
        },
        onError: (_) =>
            _showError('Could not start Google sign-in. Try again.'),
      );
      if (!mounted || auth.isSignedIn || _error != null) return;

      final url = Uri.tryParse(
        attempt?.firstFactorVerification?.externalVerificationRedirectUrl ?? '',
      );
      if (attempt == null ||
          url == null ||
          url.scheme != 'https' ||
          url.host.isEmpty ||
          url.userInfo.isNotEmpty) {
        _showError('Could not start Google sign-in. Try again.');
        return;
      }

      final result = await FlutterWebAuth2.authenticate(
        url: url.toString(),
        callbackUrlScheme: _callback.scheme,
        options: const FlutterWebAuth2Options(useWebview: false),
      );
      if (!mounted || auth.isSignedIn) return;

      final callback = Uri.tryParse(result);
      if (callback == null ||
          callback.scheme != _callback.scheme ||
          callback.authority != _callback.authority ||
          callback.path != _callback.path ||
          auth.signIn?.id != attempt.id) {
        _showError('Could not verify Google sign-in. Try again.');
        return;
      }
      final providerError = callback.queryParameters['error'];
      if (providerError != null &&
          providerError != 'external_account_not_found') {
        _showError('Google did not approve sign-in. Try again.');
        return;
      }

      final nonce = callback.queryParameters['rotating_token_nonce'];
      final resumed = await auth.safelyCall(
        context,
        () async {
          // A browser-completed attempt can change without a new client
          // timestamp. Read this attempt directly instead of polling the client.
          final id = Uri.encodeComponent(attempt.id);
          final response = await auth.fetchApiResponse(
            '/client/sign_ins/$id',
            method: clerk.HttpMethod.get,
            params: {if (nonce != null) 'rotating_token_nonce': nonce},
          );
          final verification = response.response?['first_factor_verification'];
          final error = verification is Map<String, dynamic>
              ? verification['error']
              : null;
          final needsAccount =
              response.errorCollection.containsExternalAccountNotFoundError ||
                  (error is Map<String, dynamic> &&
                      error['code'] == 'external_account_not_found') ||
                  (response.isOkay &&
                      providerError == 'external_account_not_found' &&
                      auth.signIn?.id == attempt.id &&
                      !auth.isSignedIn);
          if (needsAccount) {
            // Clerk must authorize the transfer from this client's existing
            // Google verification. The local callback cannot create a user.
            final signUp = await auth.fetchApiResponse(
              '/client/sign_ups',
              params: {'transfer': true},
            );
            return signUp.isOkay;
          }
          if (response.isError) return false;
          if (auth.signIn?.isTransferable == true ||
              auth.signUp?.isTransferable == true) {
            await auth.transfer();
          }
          return true;
        },
        onError: (_) =>
            _showError('Could not verify Google sign-in. Try again.'),
      );
      if (!mounted || auth.isSignedIn || _error != null) return;
      if (resumed != true) {
        _showError('Could not verify Google sign-in. Try again.');
        return;
      }

      if (auth.signIn?.needsSecondFactor == true ||
          auth.signIn?.needsClientTrust == true) {
        widget.onVerifySignIn();
      } else if (auth.signUp != null) {
        widget.onFinishRegistration();
      } else {
        _showError('Could not complete Google sign-in. Try again.');
      }
    } on PlatformException catch (error) {
      if (error.code != 'CANCELED') {
        _showError('Could not open Google sign-in. Try again.');
      }
    } on Exception {
      _showError('Could not complete Google sign-in. Try again.');
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        widget.onBusyChanged(false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return const SizedBox.shrink();
    }
    final auth = ClerkAuth.of(context);
    final google = auth.env.socialConnections
        .where(
            (connection) => connection.strategy == clerk.Strategy.oauthGoogle)
        .firstOrNull;
    if (google == null) return const SizedBox.shrink();

    const fallbackIcon = Icon(Icons.account_circle_outlined, size: 20);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: AppSpace.medium),
        if (_error case final message?)
          Semantics(
            liveRegion: true,
            child: Text(
              message,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        OutlinedButton.icon(
          onPressed:
              _busy || !widget.enabled ? null : () => _authenticate(auth),
          icon: google.logoUrl.isEmpty
              ? fallbackIcon
              : Image.network(
                  google.logoUrl,
                  width: 18,
                  height: 18,
                  excludeFromSemantics: true,
                  errorBuilder: (_, __, ___) => fallbackIcon,
                ),
          label: Text(widget.label),
          style: OutlinedButton.styleFrom(minimumSize: const Size(0, 52)),
        ),
      ],
    );
  }
}
