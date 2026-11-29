import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/generated/clerk_sdk_localizations_en.dart';

abstract final class ClerkConfig {
  static final localizations = <String, ClerkSdkLocalizations>{
    'en': _AuthEnglish(),
  };

  // The existing Clerk development instance's publishable key is public.
  static const publishableKey = String.fromEnvironment(
    'CLERK_PUBLISHABLE_KEY',
    defaultValue:
        'pk_test_YmFsYW5jZWQtbWFtbWFsLTEyMDYuY2xlcmsuYWNjb3VudHMuZGV2JA',
  );
}

class _AuthEnglish extends ClerkSdkLocalizationsEn {
  @override
  String get forgottenPassword => 'Reset password';
}
