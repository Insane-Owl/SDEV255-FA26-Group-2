document.addEventListener("DOMContentLoaded", () => {
    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");
    const addCourseBtn = document.getElementById("addCourseBtn");

    const API_URL = "https://sdev255-fa26-group-2.onrender.com/api/courses";

    const token =
        localStorage.getItem("ivyportal_token") ||
        localStorage.getItem("authToken");

    let currentUser = null;

    try {
        currentUser = JSON.parse(
            localStorage.getItem("ivyportal_user") ||
            localStorage.getItem("currentUser") ||
            "null"
        );
    } catch (error) {
        console.error("Unable to read user information:", error);
    }

    if (!courseGrid || !searchInput || !addCourseBtn) {
        console.error("Teacher page elements could not be found.");
        return;
    }

    const cards = new Map();
    const courses = new Map();

    let backendConnected = false;

    const connectionStatus = document.createElement("p");
    connectionStatus.style.margin = "0 0 12px";
    courseGrid.before(connectionStatus);

    function setStatus(message, error = false) {
        connectionStatus.textContent = message;
        connectionStatus.style.color = error ? "#dc2626" : "#166534";
    }

    if (!token) {
        setStatus("Please log in again to manage courses.", true);
        addCourseBtn.disabled = true;
        return;
    }

    const userRole = String(currentUser?.role || "").trim().toLowerCase();

    if (userRole && userRole !== "teacher") {
        setStatus(
            "This page requires a teacher account. Please log in with a teacher account.",
            true
        );
        addCourseBtn.disabled = true;
        return;
    }

    function getOwnerId(course) {
        const owner = course.teacher || course.teacherId || course.teacher_id;

        if (owner && typeof owner === "object") {
            return String(owner._id || owner.id || "");
        }

        return owner ? String(owner) : "";
    }

    function canManageCourse(course) {
        const userId = currentUser?.id || currentUser?._id;
        const ownerId = course.ownerId;

        return Boolean(userId && ownerId && String(userId) === ownerId);
    }

    function toBackendCourse(course) {
        return {
            course_code: course.code,
            title: course.title,
            description: course.description,
            subject_area: course.subjectArea,
            credits: Number(course.credits)
        };
    }

    function fromBackendCourse(course) {
        return {
            id: String(course._id || course.id),
            code: course.course_code || "",
            title: course.title || "",
            description: course.description || "",
            subjectArea: course.subject_area || "",
            credits: course.credits ?? null,
            ownerId: getOwnerId(course)
        };
    }

    async function backendRequest(path = "", options = {}) {
        const currentToken =
            localStorage.getItem("ivyportal_token") ||
            localStorage.getItem("authToken");

        if (!currentToken) {
            throw new Error("Your login session has expired.");
        }

        const headers = {
            "Accept": "application/json",
            "Authorization": `Bearer ${currentToken}`,
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers || {})
        };

        const response = await fetch(API_URL + path, {
            ...options,
            headers,
            signal: AbortSignal.timeout(30000)
        });

        const responseText = await response.text();

        let data = null;

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                data = { message: responseText };
            }
        }

        if (response.status === 401) {
            localStorage.removeItem("ivyportal_token");
            localStorage.removeItem("ivyportal_user");
            localStorage.removeItem("authToken");
            localStorage.removeItem("currentUser");

            window.location.href = "index.html";

            throw new Error("Please log in again.");
        }

        if (!response.ok) {
            throw new Error(
                data?.message ||
                data?.error ||
                `Request failed: ${response.status}`
            );
        }

        return data;
    }

    function updateCard(card, course) {
        card.querySelector(".course-code").textContent = course.code;
        card.querySelector(".course-title").textContent = course.title;
        card.querySelector(".course-desc").textContent = course.description;

        let subject = card.querySelector(".course-subject-area");

        if (!subject) {
            subject = document.createElement("p");
            subject.className = "course-subject-area";

            card.querySelector(".course-desc").after(subject);
        }

        subject.textContent = course.subjectArea
            ? `Subject: ${course.subjectArea}`
            : "";

        let credits = card.querySelector(".course-credits");

        if (!credits) {
            credits = document.createElement("p");
            credits.className = "course-credits";
            card.appendChild(credits);
        }

        credits.textContent =
            course.credits !== null
                ? `${course.credits} Credits`
                : "Credit hours not set";
    }

    function getCourseInformation(existing = {}) {
        const code = prompt("Enter course code:", existing.code || "");
        if (code === null) return null;

        const title = prompt("Enter course title:", existing.title || "");
        if (title === null) return null;

        const description = prompt(
            "Enter course description:",
            existing.description || ""
        );
        if (description === null) return null;

        const subjectArea = prompt(
            "Enter subject area:",
            existing.subjectArea || ""
        );
        if (subjectArea === null) return null;

        const creditsInput = prompt(
            "Enter credit hours:",
            existing.credits ?? "3"
        );
        if (creditsInput === null) return null;

        const credits = Number(creditsInput);

        if (
            !code.trim() ||
            !title.trim() ||
            !description.trim() ||
            !subjectArea.trim() ||
            !creditsInput.trim() ||
            !Number.isInteger(credits) ||
            credits < 0
        ) {
            alert("Please enter valid information in all five fields.");
            return null;
        }

        return {
            code: code.trim(),
            title: title.trim(),
            description: description.trim(),
            subjectArea: subjectArea.trim(),
            credits
        };
    }

    function filterCourses() {
        const term = searchInput.value.toLowerCase();

        cards.forEach(card => {
            card.style.display = card.textContent
                .toLowerCase()
                .includes(term)
                ? "flex"
                : "none";
        });
    }

    searchInput.addEventListener("input", filterCourses);

    function createCard(course) {
        const card = document.createElement("div");
        card.className = "course-card";

        card.innerHTML = `
            <div>
                <div class="course-code"></div>
                <h2 class="course-title"></h2>
                <p class="course-desc"></p>
                <p class="course-subject-area"></p>
                <p class="course-credits"></p>
            </div>

            <div class="teacher-action-group">
                <input type="text" placeholder="Student ID or Email">
                <button type="button" class="btn-primary enroll-btn">
                    Enroll Student
                </button>
            </div>
        `;

        updateCard(card, course);

        card.querySelector(".enroll-btn").addEventListener("click", () => {
            const input = card.querySelector("input");

            if (!input.value.trim()) {
                alert("Please enter a student ID or email.");
                return;
            }

            alert(`Enrollment demonstration for ${input.value}.`);
            input.value = "";
        });

        courseGrid.appendChild(card);

        return card;
    }

    function addManageMenu(card, id) {
        const course = courses.get(id);

        if (!course || !canManageCourse(course)) {
            return;
        }

        const menu = document.createElement("details");
        menu.className = "course-menu";

        menu.innerHTML = `
            <summary>Manage Course ▾</summary>
            <div class="course-menu-items">
                <button type="button" class="edit-course">
                    Edit Course
                </button>
                <button type="button" class="remove-course">
                    Remove Course
                </button>
            </div>
        `;

        const editButton = menu.querySelector(".edit-course");
        const removeButton = menu.querySelector(".remove-course");

        editButton.addEventListener("click", async () => {
            const current = courses.get(id);
            const updated = getCourseInformation(current);

            if (!updated) return;

            editButton.disabled = true;

            try {
                await backendRequest("/" + encodeURIComponent(id), {
                    method: "PUT",
                    body: JSON.stringify(toBackendCourse(updated))
                });

                const savedCourse = {
                    ...current,
                    ...updated
                };

                courses.set(id, savedCourse);
                updateCard(card, savedCourse);

                menu.open = false;
                filterCourses();

                setStatus("Course updated successfully.");

            } catch (error) {
                console.error("Unable to update course:", error);
                alert("Could not update course: " + error.message);
            } finally {
                editButton.disabled = false;
            }
        });

        removeButton.addEventListener("click", async () => {
            const course = courses.get(id);

            if (!confirm(`Remove "${course.title}"?`)) return;

            removeButton.disabled = true;

            try {
                await backendRequest("/" + encodeURIComponent(id), {
                    method: "DELETE"
                });

                courses.delete(id);
                cards.delete(id);
                card.remove();

                setStatus("Course removed successfully.");

            } catch (error) {
                console.error("Unable to remove course:", error);
                alert("Could not remove course: " + error.message);
            } finally {
                removeButton.disabled = false;
            }
        });

        const enrollment = card.querySelector(".teacher-action-group");

        if (enrollment) {
            card.insertBefore(menu, enrollment);
        } else {
            card.appendChild(menu);
        }
    }

    function addCourseToPage(course) {
        courses.set(course.id, course);

        const card = createCard(course);
        cards.set(course.id, card);

        addManageMenu(card, course.id);
    }

    addCourseBtn.addEventListener("click", async () => {
        if (!backendConnected) {
            alert("The backend is not connected.");
            return;
        }

        const information = getCourseInformation();

        if (!information) return;

        addCourseBtn.disabled = true;

        try {
            const response = await backendRequest("", {
                method: "POST",
                body: JSON.stringify(toBackendCourse(information))
            });

            const saved = response?.course || response?.data || response;

            if (!saved || !(saved._id || saved.id)) {
                throw new Error("The backend did not return a course ID.");
            }

            const course = fromBackendCourse(saved);

            addCourseToPage(course);
            filterCourses();

            setStatus("Course created successfully!");

        } catch (error) {
            console.error("Unable to create course:", error);
            alert("Could not create course: " + error.message);
        } finally {
            addCourseBtn.disabled = false;
        }
    });

    async function initializeBackend() {
        setStatus("Connecting to backend...");
        addCourseBtn.disabled = true;

        try {
            const response = await backendRequest();

            const backendCourses = Array.isArray(response)
                ? response
                : response?.courses;

            if (!Array.isArray(backendCourses)) {
                throw new Error("The backend did not return a course list.");
            }

            courseGrid.replaceChildren();

            cards.clear();
            courses.clear();

            backendConnected = true;

            backendCourses.forEach(rawCourse => {
                const course = fromBackendCourse(rawCourse);
                addCourseToPage(course);
            });

            setStatus(
                `Connected to backend — showing ${backendCourses.length} database course(s).`
            );

            filterCourses();

        } catch (error) {
            backendConnected = false;

            console.error("Backend connection error:", error);

            setStatus("Backend connection failed: " + error.message, true);

        } finally {
            addCourseBtn.disabled = !backendConnected;
        }
    }

    initializeBackend();
});