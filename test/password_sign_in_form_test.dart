import 'dart:convert';
import 'dart:io';

import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/utils/clerk_file_cache.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:oralyn/core/config/clerk_config.dart';
import 'package:oralyn/core/routes/app_routes.dart';
import 'package:oralyn/core/theme/app_theme.dart';
import 'package:oralyn/views/screens/auth/auth_artwork.dart';
import 'package:oralyn/views/screens/auth/auth_button.dart';
import 'package:oralyn/views/screens/auth/auth_code_digits.dart';
import 'package:oralyn/core/theme/app_tokens.dart';

void main() {
  testWidgets('Google sign-in checks the callback and honors the next factor',
      (tester) async {
    final api = _SignInApi(googleEnabled: true);
    final auth = await _createAuth(api);
    addTearDown(auth.terminate);
    const channel = MethodChannel('flutter_web_auth_2');
    var callbackHost = 'different-host';
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      channel,
      (call) async {
        if (call.method == 'clearAllDanglingCalls') return null;
        expect(call.method, 'authenticate');
        expect(call.arguments['callbackUrlScheme'], 'com.oralyn.oralyn');
        expect(call.arguments['url'],
            'https://accounts.google.com/o/oauth2/v2/auth');
        return 'com.oralyn.oralyn://$callbackHost?rotating_token_nonce=fixture';
      },
    );
    addTearDown(() => tester.binding.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null));
    await tester.pumpWidget(_app(auth));
    await tester.tap(find.text('Log in'));
    await tester.pumpAndSettle();
    final google = find.text('Continue with Google');
    await tester.ensureVisible(google);
    await tester.tap(google);
    await tester.pumpAndSettle();
    expect(api.attempts.single['strategy'], clerk.Strategy.oauthGoogle);
    expect(api.attempts.single['redirect_url'],
        'com.oralyn.oralyn://clerk-callback');
    expect(find.text('Could not verify Google sign-in. Try again.'),
        findsOneWidget);
    expect(api.googleCallbacks, isEmpty);
    expect(auth.isSignedIn, isFalse);

    callbackHost = 'clerk-callback';
    await tester.ensureVisible(google);
    await tester.tap(google);
    await tester.pumpAndSettle();
    expect(api.googleCallbacks, ['fixture']);
    expect(find.text('Two-step verification'), findsOneWidget);
    expect(auth.isSignedIn, isFalse);
    await tester.pumpWidget(const SizedBox.shrink());
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('Google callback reads the attempt even at the same timestamp',
      (tester) async {
    final api = _SignInApi(googleEnabled: true);
    final auth = await _createAuth(api);
    addTearDown(auth.terminate);
    const channel = MethodChannel('flutter_web_auth_2');
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      if (call.method == 'clearAllDanglingCalls') return null;
      expect(call.method, 'authenticate');
      api.googleBrowserReturned = true;
      return 'com.oralyn.oralyn://clerk-callback';
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));

    await tester.pumpWidget(_app(auth, initialRoute: AppRoutes.login));
    await tester.pumpAndSettle();
    final google = find.text('Continue with Google');
    await tester.ensureVisible(google);
    await tester.tap(google);
    await tester.pumpAndSettle();

    expect(api.googleCallbacks, [null]);
    expect(api.googleTransfers, 0);
    expect(find.text('Two-step verification'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('A new Google identity is transferred into Clerk registration',
      (tester) async {
    final api = _SignInApi(googleEnabled: true, newGoogleAccount: true);
    final auth = await _createAuth(api);
    addTearDown(auth.terminate);
    const channel = MethodChannel('flutter_web_auth_2');
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      if (call.method == 'clearAllDanglingCalls') return null;
      expect(call.method, 'authenticate');
      api.googleBrowserReturned = true;
      return 'com.oralyn.oralyn://clerk-callback?error=external_account_not_found';
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));

    await tester.pumpWidget(_app(auth, initialRoute: AppRoutes.register));
    await tester.pumpAndSettle();
    final google = find.text('Sign up with Google');
    await tester.ensureVisible(google);
    await tester.tap(google);
    await tester.pumpAndSettle();

    expect(api.attempts.single['strategy'], clerk.Strategy.oauthGoogle);
    expect(api.googleCallbacks, [null]);
    expect(api.googleTransfers, 1);
    expect(auth.signUp?.id, 'fixture-google-sign-up');
    expect(auth.signUp?.emailAddress, 'sample@example.com');
    expect(find.text('Create your account'), findsOneWidget);
    expect(google, findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('password sign-in submits both fields and hands off verification',
      (tester) async {
    final api = _SignInApi();
    final auth = await _createAuth(api);
    addTearDown(auth.terminate);
    await tester.pumpWidget(_app(auth));
    await tester.tap(find.text('Log in'));
    await tester.pumpAndSettle();

    final fields = find.byType(TextFormField);
    expect(fields, findsNWidgets(2));
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Enter your password.'), findsOneWidget);
    expect(api.attempts, isEmpty);
    await tester.enterText(fields.first, '  sample@example.com  ');
    await tester.enterText(fields.last, 'Wrong password');
    final passwordInput = find.descendant(
      of: fields.last,
      matching: find.byType(EditableText),
    );
    await tester.tap(find.byTooltip('Show password'));
    await tester.pump();
    expect(tester.widget<EditableText>(passwordInput).obscureText, isFalse);
    await tester.tap(find.byTooltip('Hide password'));
    await tester.pump();
    expect(tester.widget<EditableText>(passwordInput).obscureText, isTrue);
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Incorrect password'), findsOneWidget);
    expect(fields, findsNWidgets(2));
    expect(api.attempts.single['identifier'], 'sample@example.com');
    expect(api.attempts.single['password'], 'Wrong password');

    await tester.enterText(fields.last, 'Correct password');
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(api.attempts.last['password'], 'Correct password');
    expect(find.text('Two-step verification'), findsOneWidget);
    final authenticator = find.text('Use your authenticator app');
    expect(authenticator, findsOneWidget);
    await tester.tap(authenticator);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 450));
    expect(find.text('Enter the code generated by your authenticator app'),
        findsOneWidget);
    expect(find.text('Use password sign-in'), findsOneWidget);
    expect(find.widgetWithText(TextButton, 'Resend'), findsOneWidget);
    final boxes = find.descendant(
      of: find.byType(AuthCodeDigits),
      matching: find.byWidgetPredicate((widget) =>
          widget is DecoratedBox &&
          widget.decoration is BoxDecoration &&
          (widget.decoration as BoxDecoration).borderRadius ==
              const BorderRadius.all(Radius.circular(AppRadius.control))),
    );
    expect(boxes, findsNWidgets(6));
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 620);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    final slotWidth = tester.getSize(boxes.first).width;
    for (var index = 1; index < 6; index++) {
      expect(tester.getSize(boxes.at(index)).width, closeTo(slotWidth, .01));
    }
    expect(tester.getBottomRight(boxes.last).dx, lessThanOrEqualTo(320));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });
  testWidgets('auth panels move over the same backdrop and respect system back',
      (tester) async {
    final auth = await _createAuth(_SignInApi());
    addTearDown(auth.terminate);
    await tester.pumpWidget(_app(auth));
    await tester.pumpAndSettle();
    final backdrop = tester.element(find.byType(AuthBackdrop));
    final welcome = find.text('Welcome to Oralyn');
    final login = find.text('Welcome back');

    await tester.tap(find.text('Log in'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 120));
    final inMotion = tester.getTopLeft(login).dy;
    expect(inMotion, greaterThan(0));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(login).dy, lessThan(inMotion));
    final loginInputHeight =
        tester.getSize(find.byType(TextFormField).first).height;
    final loginButtonHeight =
        tester.getSize(find.byType(AuthPrimaryButton).last).height;
    expect(tester.element(find.byType(AuthBackdrop)), same(backdrop));
    expect(await tester.binding.handlePopRoute(), isTrue);
    await tester.pumpAndSettle();
    expect(login, findsNothing);
    expect(welcome.hitTestable(), findsOneWidget);

    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();
    expect(find.text('Create your account'), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(3));
    expect(tester.getSize(find.byType(TextFormField).first).height,
        loginInputHeight);
    final registerButton = find.ancestor(
        of: find.text('Continue'), matching: find.byType(AuthPrimaryButton));
    expect(tester.getSize(registerButton).height, loginButtonHeight);
    expect(find.byIcon(Icons.mail_outline_rounded), findsOneWidget);
    final returnToLogin = find.text('Already have an account? Sign in');
    await tester.ensureVisible(returnToLogin);
    await tester.tap(returnToLogin);
    await tester.pumpAndSettle();
    expect(login.hitTestable(), findsOneWidget);
    expect(find.byType(TextFormField), findsNWidgets(2));
    expect(tester.element(find.byType(AuthBackdrop)), same(backdrop));
    expect(tester.takeException(), isNull);
  });

  testWidgets('compact auth scrolls above the keyboard with reduced motion',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 620);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetViewInsets);
    final auth = await _createAuth(_SignInApi());
    addTearDown(auth.terminate);
    await tester.pumpWidget(_app(auth, accessible: true));
    final start = find.text('Log in');
    await tester.ensureVisible(start);
    await tester.tap(start);
    await tester.pump();
    expect(find.text('Welcome back').hitTestable(), findsOneWidget);

    final password = find.byType(TextFormField).last;
    await tester.ensureVisible(password);
    await tester.showKeyboard(password);
    tester.view.viewInsets = const FakeViewPadding(bottom: 250);
    await tester.pump();
    await tester.ensureVisible(password);
    await tester.pump();
    expect(tester.getBottomLeft(password).dy, lessThanOrEqualTo(370));

    final submit = find.text('Sign in');
    await tester.ensureVisible(submit);
    await tester.pump();
    expect(submit.hitTestable(), findsOneWidget);
    expect(await tester.binding.handlePopRoute(), isTrue);
    await tester.pump();
    expect(find.text('Welcome back'), findsOneWidget);
    tester.view.resetViewInsets();
    await tester.pump();
    expect(await tester.binding.handlePopRoute(), isTrue);
    await tester.pump();
    expect(find.text('Welcome back'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'named auth entry points and professional access keep their forms',
      (tester) async {
    final auth = await _createAuth(_SignInApi());
    addTearDown(auth.terminate);
    for (final (path, title) in [
      (AppRoutes.login, 'Welcome back'),
      (AppRoutes.register, 'Create your account'),
      (AppRoutes.forgotPassword, 'Reset password'),
      (AppRoutes.doctorLogin, 'Doctor sign in'),
      (AppRoutes.doctorRegister, 'Create a Doctor account'),
    ]) {
      await tester.pumpWidget(_app(auth, initialRoute: path));
      await tester.pumpAndSettle();
      expect(find.text(title), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
    expect(find.text('Create a patient account'), findsNothing);

    await tester.pumpWidget(_app(auth, initialRoute: '/admin/login'));
    await tester.pumpAndSettle();
    expect(find.text('Admin sign in'), findsNothing);
    expect(find.text('Doctor access'), findsOneWidget);

    // A signed-out protected route still uses the same authentication entry.
    await tester.pumpWidget(_app(auth, initialRoute: AppRoutes.doctorApply));
    await tester.pumpAndSettle();
    final backdrop = tester.element(find.byType(AuthBackdrop));
    await tester.tap(find.text('Doctor access'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Apply as Doctor'));
    await tester.pumpAndSettle();
    expect(find.text('Create a Doctor account'), findsOneWidget);
    expect(tester.element(find.byType(AuthBackdrop)), same(backdrop));
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Professional access'), findsOneWidget);
  });
}

Future<ClerkAuthState> _createAuth(_SignInApi api) => ClerkAuthState.create(
      config: ClerkAuthConfig(
        publishableKey:
            'pk_test_${base64Encode(utf8.encode('fixture.example'))}',
        persistor: clerk.Persistor.none,
        localizations: ClerkConfig.localizations,
        fileCache: _NoFileCache(),
        httpService: api,
        clientRefreshPeriod: Duration.zero,
        sessionTokenPolling: false,
        telemetryPeriod: Duration.zero,
      ),
    );

Widget _app(ClerkAuthState auth,
        {String initialRoute = AppRoutes.authChoice,
        bool accessible = false}) =>
    ClerkAuth(
      authState: auth,
      child: MaterialApp(
        key: ValueKey(initialRoute),
        theme: AppTheme.light,
        initialRoute: initialRoute,
        onGenerateInitialRoutes: (path) =>
            [AppRoutes.onGenerateRoute(RouteSettings(name: path))],
        onGenerateRoute: AppRoutes.onGenerateRoute,
        builder: accessible
            ? (context, child) => MediaQuery(
                  data: MediaQuery.of(context).copyWith(
                    textScaler: const TextScaler.linear(1.5),
                    disableAnimations: true,
                  ),
                  child: child!,
                )
            : null,
      ),
    );

class _NoFileCache extends ClerkFileCache {
  @override
  Stream<File> stream(Uri uri,
          {Duration ttl = ClerkFileCache.defaultTTL,
          Map<String, String>? headers}) =>
      const Stream.empty();
}

class _SignInApi extends clerk.DefaultHttpService {
  _SignInApi({this.googleEnabled = false, this.newGoogleAccount = false});

  final bool googleEnabled;
  final bool newGoogleAccount;
  final attempts = <Map<String, dynamic>>[];
  final googleCallbacks = <String?>[];
  bool googleBrowserReturned = false;
  int googleTransfers = 0;

  Map<String, Object> _mfaSignIn(String id) => {
        'id': id,
        'identifier': 'sample@example.com',
        'status': 'needs_second_factor',
        'supported_second_factors': [
          {'strategy': 'totp'},
        ],
      };

  http.Response _signInResponse(Map<String, Object> signIn) => http.Response(
        jsonEncode({
          'response': signIn,
          'client': {
            'id': 'fixture-client',
            'updated_at': 2000,
            'sessions': [],
            'sign_in': signIn,
          },
        }),
        200,
      );

  @override
  Future<http.Response> send(clerk.HttpMethod method, Uri uri,
      {Map<String, String>? headers,
      Map<String, dynamic>? params,
      String? body}) async {
    if (uri.path.endsWith('/environment')) {
      return http.Response(
          jsonEncode({
            'auth_config': {
              'identification_strategies': [
                'email_address',
                if (googleEnabled) 'oauth_google',
              ],
              'first_factors': [
                'password',
                'reset_password_email_code',
                if (googleEnabled) 'oauth_google',
              ],
            },
            'user_settings': {
              'attributes': {
                'email_address': {
                  'enabled': true,
                  'required': true,
                  'verifications': ['email_code'],
                },
                'password': {'enabled': true, 'required': true},
              },
              if (googleEnabled)
                'social': {
                  'oauth_google': {
                    'enabled': true,
                    'authenticatable': true,
                    'strategy': 'oauth_google',
                  },
                },
            },
          }),
          200);
    }
    if (uri.path.endsWith('/client')) {
      return http.Response(
          jsonEncode({
            'response': {'id': 'fixture-client', 'sessions': []},
          }),
          200);
    }
    if (uri.path.endsWith('/sign_ups') && params?['transfer'] == true) {
      googleTransfers++;
      final signUp = {
        'id': 'fixture-google-sign-up',
        'status': 'missing_requirements',
        'email_address': 'sample@example.com',
        'required_fields': ['password'],
        'optional_fields': [],
        'missing_fields': ['password'],
        'unverified_fields': [],
        'password_enabled': true,
        'unsafe_metadata': {},
        'public_metadata': {},
        'verifications': {},
        'custom_action': false,
      };
      return http.Response(
        jsonEncode({
          'response': signUp,
          'client': {
            'id': 'fixture-client',
            'sessions': [],
            'sign_up': signUp,
          },
        }),
        200,
      );
    }
    if (uri.path.endsWith('/sign_ins/fixture-google-sign-in')) {
      googleCallbacks.add(uri.queryParameters['rotating_token_nonce'] ??
          params?['rotating_token_nonce'] as String?);
      if (googleBrowserReturned && newGoogleAccount) {
        return http.Response(
          jsonEncode({
            'errors': [
              {
                'code': 'external_account_not_found',
                'message': 'Invalid external account',
              },
            ],
          }),
          404,
        );
      }
      return _signInResponse(_mfaSignIn('fixture-google-sign-in'));
    }
    if (uri.path.endsWith('/sign_ins')) {
      attempts.add(Map.of(params!));
      if (params['password'] == 'Wrong password') {
        return http.Response(
            jsonEncode({
              'errors': [
                {
                  'code': 'form_password_incorrect',
                  'message': 'Incorrect password',
                  'long_message': 'Incorrect password'
                },
              ],
            }),
            422);
      }
      final signIn = params['strategy'] == clerk.Strategy.oauthGoogle
          ? {
              'id': 'fixture-google-sign-in',
              'status': 'needs_first_factor',
              'first_factor_verification': {
                'status': 'unverified',
                'strategy': 'oauth_google',
                'external_verification_redirect_url':
                    'https://accounts.google.com/o/oauth2/v2/auth',
              },
            }
          : _mfaSignIn('fixture-sign-in');
      return _signInResponse(signIn);
    }
    return http.Response('{}', 200);
  }
}
