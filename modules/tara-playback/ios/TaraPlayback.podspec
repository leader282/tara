Pod::Spec.new do |s|
  s.name           = 'TaraPlayback'
  s.version        = '1.0.0'
  s.summary        = 'Keeps Listen together playing when the phone locks'
  s.description    = 'Keeps Listen together playing when the phone locks'
  s.author         = ''
  s.homepage       = 'https://github.com/leader282/tara'
  s.platforms      = {
    :ios => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
