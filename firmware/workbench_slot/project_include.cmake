# File names in assertions and debug information start at the user's folder, so the image does not depend on whose it is.
idf_build_set_property(COMPILE_OPTIONS "-ffile-prefix-map=$ENV{HOME}=~" APPEND)
