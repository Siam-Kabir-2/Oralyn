import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/core/config/api_config.dart';
import 'package:oralyn/services/api_settings_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('uses the hosted server instead of the retired default tunnel',
      () async {
    SharedPreferences.setMockInitialValues({
      'oralyn_api_base_url':
          'https://manufacturing-yea-guild-roommates.trycloudflare.com/predict',
    });
    expect(
      await ApiSettingsService().getPredictionUri(),
      ApiConfig.predictionUri,
    );
  });

  test('honors a deliberate custom server until it is reset', () async {
    SharedPreferences.setMockInitialValues({
      'oralyn_api_base_url': 'https://example.trycloudflare.com/predict',
    });
    final service = ApiSettingsService();
    expect(
        (await service.getPredictionUri()).host, 'example.trycloudflare.com');
    await service.resetPredictionUrl();
    expect(await service.getPredictionUri(), ApiConfig.predictionUri);
  });

  test('adds the default prediction path to a Cloudflare base URL', () {
    expect(
      ApiSettingsService.normalizePredictionUrl(
        ' https://example.trycloudflare.com/ ',
      ),
      'https://example.trycloudflare.com/predict',
    );
  });

  test('corrects a Swagger docs prediction URL', () {
    expect(
      ApiSettingsService.normalizePredictionUrl(
        'https://example.trycloudflare.com/docs/predict',
      ),
      'https://example.trycloudflare.com/predict',
    );
  });

  test('rejects non-HTTPS and query parameters', () {
    expect(
      () => ApiSettingsService.normalizePredictionUrl('http://example.test'),
      throwsFormatException,
    );
    expect(
      () => ApiSettingsService.normalizePredictionUrl(
        'https://example.test/predict?debug=true',
      ),
      throwsFormatException,
    );
  });
}
