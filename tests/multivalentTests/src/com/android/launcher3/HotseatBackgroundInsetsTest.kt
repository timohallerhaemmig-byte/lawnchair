/*
 * Copyright (C) 2026 Lawnchair
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package com.android.launcher3

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SmallTest
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith

@SmallTest
@RunWith(AndroidJUnit4::class)
class HotseatBackgroundInsetsTest {

    @Test
    fun horizontalDockIconBandUsesItsMeasuredBoundsAndUserInsets() {
        assertArrayEquals(
            intArrayOf(24, 12, 24, 20),
            Hotseat.calculateBackgroundInsets(1032, 116, 24, 12, 24, 20),
        )
    }

    @Test
    fun verticalDockIconBandUsesItsMeasuredBoundsAndUserInsets() {
        assertArrayEquals(
            intArrayOf(16, 18, 16, 18),
            Hotseat.calculateBackgroundInsets(92, 1080, 16, 18, 16, 18),
        )
    }

    @Test
    fun zeroSizedOrFullyInsetIconBandDoesNotDrawGlass() {
        assertNull(Hotseat.calculateBackgroundInsets(0, 116, 0, 0, 0, 0))
        assertNull(Hotseat.calculateBackgroundInsets(1032, 116, 600, 12, 600, 20))
    }
}
